import ExpoModulesCore
import UIKit

struct ZSSliderColors: Record {
  @Field var activeTrack: UIColor? = nil
  @Field var inactiveTrack: UIColor? = nil
  @Field var thumb: UIColor? = nil
  @Field var activeTick: UIColor? = nil
  @Field var inactiveTick: UIColor? = nil
}

/// Everything the gesture and drawing code reads, taken together on each props update.
struct ZSSliderConfig {
  var stops: [Double] = []
  var stopValues: [Double] = []
  var min: Double = 0
  var max: Double = 1
  var limitLow: Double = 0
  var limitHigh: Double = 1
  var minDistance: Double = 0
  var allowCross = false
  var a11yStops: [Double] = []
}

/// The thumb rules of ZSSlider / ZSRangeSlider, in track positions (0 at the start, 1 at the end).
/// Mirrors src/ui/ZSSlider/scale.ts and android/.../ZSSliderView.kt: change all three together.
struct ZSSliderEngine {
  static let eps = 1e-6
  let config: ZSSliderConfig

  private var discrete: Bool { !config.stops.isEmpty }

  private func allowedStops() -> [Double] {
    config.stops.filter { $0 >= config.limitLow - Self.eps && $0 <= config.limitHigh + Self.eps }
  }

  func nearestStopIndex(_ position: Double) -> Int {
    var best = -1
    var bestDistance = Double.greatestFiniteMagnitude
    for (index, stop) in config.stops.enumerated() where stop >= config.limitLow - Self.eps && stop <= config.limitHigh + Self.eps {
      let distance = abs(stop - position)
      if distance < bestDistance - Self.eps {
        best = index
        bestDistance = distance
      }
    }
    if best >= 0 { return best }
    for (index, stop) in config.stops.enumerated() {
      let distance = abs(stop - position)
      if distance < bestDistance - Self.eps {
        best = index
        bestDistance = distance
      }
    }
    return best
  }

  /// Index of the stop at `position`, or -1 when continuous.
  func stopIndex(of position: Double) -> Int {
    discrete ? nearestStopIndex(position) : -1
  }

  func snap(_ position: Double) -> Double {
    let clamped = Swift.min(Swift.max(position, config.limitLow), config.limitHigh)
    return discrete ? config.stops[nearestStopIndex(clamped)] : clamped
  }

  private func value(at position: Double) -> Double {
    if discrete {
      let index = nearestStopIndex(position)
      return index >= 0 && index < config.stopValues.count ? config.stopValues[index] : config.min
    }
    return config.min + Swift.min(Swift.max(position, 0), 1) * (config.max - config.min)
  }

  private func linearPosition(_ value: Double) -> Double {
    let span = config.max - config.min
    return span > 0 ? Swift.min(Swift.max((value - config.min) / span, 0), 1) : 0
  }

  func maxStart(for endPosition: Double) -> Double? {
    let endValue = value(at: endPosition)
    if discrete {
      return allowedStops().last(where: { $0 <= endPosition + Self.eps && endValue - value(at: $0) >= config.minDistance - Self.eps })
    }
    let position = Swift.min(linearPosition(endValue - config.minDistance), endPosition)
    return position < config.limitLow - Self.eps ? nil : Swift.max(position, config.limitLow)
  }

  func minEnd(for startPosition: Double) -> Double? {
    let startValue = value(at: startPosition)
    if discrete {
      return allowedStops().first(where: { $0 >= startPosition - Self.eps && value(at: $0) - startValue >= config.minDistance - Self.eps })
    }
    let position = Swift.max(linearPosition(startValue + config.minDistance), startPosition)
    return position > config.limitHigh + Self.eps ? nil : Swift.min(position, config.limitHigh)
  }

  private func bounded(_ positions: [Double], thumb: Int, position: Double) -> Double {
    if positions.count == 1 { return position }
    if thumb == 0 {
      guard let limit = maxStart(for: positions[1]) else { return positions[0] }
      return Swift.min(position, limit)
    }
    guard let limit = minEnd(for: positions[0]) else { return positions[1] }
    return Swift.max(position, limit)
  }

  /// Moves `active` towards `raw`. Returns the new positions and the moving thumb, which changes when it crosses.
  func move(_ positions: [Double], active: Int, raw: Double) -> ([Double], Int) {
    let position = snap(raw)
    if positions.count == 1 { return ([position], 0) }
    if config.allowCross && config.minDistance <= 0 {
      var moved = positions
      moved[active] = position
      return moved[0] > moved[1] + Self.eps ? ([moved[1], moved[0]], 1 - active) : (moved, active)
    }
    var next = positions
    next[active] = bounded(positions, thumb: active, position: position)
    return (next, active)
  }

  /// One screen reader step on `thumb` (+1 towards the end). Never crosses. Returns nil when nothing moves.
  func adjust(_ positions: [Double], thumb: Int, direction: Int) -> [Double]? {
    let current = positions[thumb]
    let target = direction > 0 ? config.a11yStops.first(where: { $0 > current + Self.eps }) : config.a11yStops.last(where: { $0 < current - Self.eps })
    guard let target else { return nil }
    let next = bounded(positions, thumb: thumb, position: target)
    if abs(next - current) <= Self.eps { return nil }
    var result = positions
    result[thumb] = next
    return result
  }
}

/// One thumb for VoiceOver: adjustable, stepping through the precomputed stops.
final class ZSSliderThumbElement: UIAccessibilityElement {
  var onAdjust: ((Int) -> Void)?

  override func accessibilityIncrement() {
    onAdjust?(1)
  }

  override func accessibilityDecrement() {
    onAdjust?(-1)
  }
}

/// ZSSlider / ZSRangeSlider on iOS: the system slider's measures (6pt track across the whole width, 36×24pt white
/// capsule thumb) with the gesture rules both platforms share. A horizontal pan drags; a vertical one is left to
/// the scroll view around it.
final class ZSSliderView: ExpoView, UIGestureRecognizerDelegate {
  let onValueChange = EventDispatcher()
  let onValueChangeEnd = EventDispatcher()

  var thumbCount = 1
  var positionsProp: [Double] = [0]
  var stops: [Double] = []
  var stopValues: [Double] = []
  var min: Double = 0
  var max: Double = 1
  var limits: [Double] = [0, 1]
  var minDistance: Double = 0
  var allowCross = false
  var haptics = false
  var enabled = true
  var rtl = false
  var colors: ZSSliderColors?
  var a11yStops: [Double] = []
  var a11yTexts: [String] = []
  var thumbTexts: [String] = []
  var thumbLabels: [String] = []
  var thumbTestIDs: [String] = []

  private static let trackHeight: CGFloat = 6
  private static let thumbSize = CGSize(width: 36, height: 24)
  /// Half the thumb: where thumb centres start. JS uses the same value (sliderMetrics).
  private static let inset: CGFloat = 18
  private static let hitRadius: CGFloat = 24
  private static let tickDiameter: CGFloat = 2
  private static let tickMinGap: CGFloat = 8
  private static let pressedScale: CGFloat = 1.15
  private static let a11yMinTarget: CGFloat = 44

  private var engine = ZSSliderEngine(config: ZSSliderConfig())
  private var positions: [Double] = [0]
  private var dragging = false
  private var activeThumb = -1
  private var touchDownX: CGFloat = 0

  private let inactiveTrackView = UIView()
  private let activeTrackView = UIView()
  private let activeTicks = CAShapeLayer()
  private let inactiveTicks = CAShapeLayer()
  private var thumbViews: [UIView] = []
  private var elements: [ZSSliderThumbElement] = []
  private let feedback = UISelectionFeedbackGenerator()
  private lazy var pan = UIPanGestureRecognizer(target: self, action: #selector(handlePan(_:)))
  private lazy var tap = UITapGestureRecognizer(target: self, action: #selector(handleTap(_:)))

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    isAccessibilityElement = false
    inactiveTrackView.isUserInteractionEnabled = false
    activeTrackView.isUserInteractionEnabled = false
    inactiveTrackView.layer.cornerRadius = Self.trackHeight / 2
    activeTrackView.layer.cornerRadius = Self.trackHeight / 2
    addSubview(inactiveTrackView)
    addSubview(activeTrackView)
    layer.addSublayer(inactiveTicks)
    layer.addSublayer(activeTicks)
    pan.delegate = self
    tap.delegate = self
    addGestureRecognizer(pan)
    addGestureRecognizer(tap)
    syncThumbs()
  }

  // MARK: - Props

  func applyProps() {
    let count = thumbCount == 2 ? 2 : 1
    engine = ZSSliderEngine(config: ZSSliderConfig(
      stops: stops,
      stopValues: stopValues,
      min: min,
      max: max,
      limitLow: limits.first ?? 0,
      limitHigh: limits.count > 1 ? limits[1] : 1,
      minDistance: minDistance,
      allowCross: allowCross,
      a11yStops: a11yStops
    ))
    if !dragging || positions.count != count {
      positions = (0..<count).map { index in
        let value = index < positionsProp.count ? positionsProp[index] : (index == 0 ? 0 : 1)
        return Swift.min(Swift.max(value, 0), 1)
      }
    }
    syncThumbs()
    inactiveTrackView.backgroundColor = colors?.inactiveTrack ?? .systemFill
    activeTrackView.backgroundColor = colors?.activeTrack ?? tintColor
    activeTicks.fillColor = (colors?.activeTick ?? .systemFill).cgColor
    inactiveTicks.fillColor = (colors?.inactiveTick ?? tintColor).cgColor
    thumbViews.forEach { $0.backgroundColor = colors?.thumb ?? .white }
    pan.isEnabled = enabled
    tap.isEnabled = enabled
    setNeedsLayout()
  }

  private func syncThumbs() {
    let count = positions.count
    while thumbViews.count < count {
      let thumb = UIView()
      thumb.isUserInteractionEnabled = false
      thumb.bounds = CGRect(origin: .zero, size: Self.thumbSize)
      thumb.layer.cornerRadius = Self.thumbSize.height / 2
      thumb.layer.shadowColor = UIColor.black.cgColor
      thumb.layer.shadowOpacity = 0.12
      thumb.layer.shadowRadius = 6
      thumb.layer.shadowOffset = CGSize(width: 0, height: 2)
      thumb.backgroundColor = .white
      addSubview(thumb)
      thumbViews.append(thumb)
      let element = ZSSliderThumbElement(accessibilityContainer: self)
      let thumbIndex = elements.count
      element.onAdjust = { [weak self] direction in self?.adjust(thumb: thumbIndex, direction: direction) }
      elements.append(element)
    }
    while thumbViews.count > count {
      thumbViews.removeLast().removeFromSuperview()
      elements.removeLast()
    }
    for (index, element) in elements.enumerated() {
      element.accessibilityLabel = index < thumbLabels.count ? thumbLabels[index] : nil
      element.accessibilityIdentifier = index < thumbTestIDs.count ? thumbTestIDs[index] : nil
      element.accessibilityTraits = enabled ? .adjustable : [.adjustable, .notEnabled]
      element.accessibilityValue = text(for: index)
    }
  }

  // MARK: - Layout

  override func layoutSubviews() {
    super.layoutSubviews()
    layoutTrack()
  }

  private func center(of position: Double) -> CGFloat {
    let fromStart = Self.inset + CGFloat(position) * Swift.max(bounds.width - Self.inset * 2, 0)
    return rtl ? bounds.width - fromStart : fromStart
  }

  private func position(at x: CGFloat) -> Double {
    let track = bounds.width - Self.inset * 2
    guard track > 0 else { return 0 }
    let fromStart = rtl ? bounds.width - x : x
    return Double(Swift.min(Swift.max((fromStart - Self.inset) / track, 0), 1))
  }

  private func layoutTrack() {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    let midY = bounds.midY
    let trackRect = CGRect(x: 0, y: midY - Self.trackHeight / 2, width: bounds.width, height: Self.trackHeight)
    inactiveTrackView.frame = trackRect
    let centers = positions.map { center(of: $0) }
    let low: CGFloat
    let high: CGFloat
    if centers.count == 2 {
      low = Swift.min(centers[0], centers[1])
      high = Swift.max(centers[0], centers[1])
    } else if rtl {
      low = centers[0]
      high = bounds.width
    } else {
      low = 0
      high = centers[0]
    }
    activeTrackView.frame = CGRect(x: low, y: trackRect.minY, width: Swift.max(high - low, 0), height: Self.trackHeight)
    layoutTicks(midY: midY)
    let target = CGSize(width: Swift.max(Self.thumbSize.width, Self.a11yMinTarget), height: Swift.max(Self.thumbSize.height, Self.a11yMinTarget))
    let lefts = targetLefts(centers, width: target.width)
    for (index, thumb) in thumbViews.enumerated() where index < centers.count {
      thumb.center = CGPoint(x: centers[index], y: midY)
      elements[index].accessibilityFrameInContainerSpace = CGRect(x: lefts[index], y: midY - target.height / 2, width: target.width, height: target.height)
    }
    if activeThumb >= 0 && activeThumb < thumbViews.count { bringSubviewToFront(thumbViews[activeThumb]) }
    CATransaction.commit()
  }

  /// Left edges of the VoiceOver targets. Two close thumbs split the space at their midpoint, the start thumb taking
  /// the start side, so each stays reachable by touch. Mirrors ZSSliderView.kt.
  private func targetLefts(_ centers: [CGFloat], width: CGFloat) -> [CGFloat] {
    guard centers.count == 2, abs(centers[1] - centers[0]) < width else { return centers.map { $0 - width / 2 } }
    let mid = (centers[0] + centers[1]) / 2
    return rtl ? [mid, mid - width] : [mid - width, mid]
  }

  private func layoutTicks(midY: CGFloat) {
    let active = UIBezierPath()
    let inactive = UIBezierPath()
    let stops = engine.config.stops
    let trackWidth = Swift.max(bounds.width - Self.inset * 2, 0)
    let crowded = zip(stops, stops.dropFirst()).contains { CGFloat($1 - $0) * trackWidth < Self.tickMinGap }
    if stops.count >= 2 && !crowded {
      let low = positions.count == 2 ? positions[0] : 0
      let high = positions.count == 2 ? positions[1] : positions[0]
      for stop in stops {
        let rect = CGRect(x: center(of: stop) - Self.tickDiameter / 2, y: midY - Self.tickDiameter / 2, width: Self.tickDiameter, height: Self.tickDiameter)
        let inside = stop >= low - ZSSliderEngine.eps && stop <= high + ZSSliderEngine.eps
        (inside ? active : inactive).append(UIBezierPath(ovalIn: rect))
      }
    }
    activeTicks.path = active.cgPath
    inactiveTicks.path = inactive.cgPath
  }

  // MARK: - Gestures

  override func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
    guard enabled else { return false }
    if gestureRecognizer === pan {
      let velocity = pan.velocity(in: self)
      return abs(velocity.x) >= abs(velocity.y)
    }
    return true
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
    if gestureRecognizer === pan { touchDownX = touch.location(in: self).x }
    return true
  }

  // A scroll view around the slider waits for the pan to fail, so a horizontal drag never scrolls it.
  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldBeRequiredToFailBy otherGestureRecognizer: UIGestureRecognizer) -> Bool {
    gestureRecognizer === pan && otherGestureRecognizer.view is UIScrollView
  }

  @objc private func handlePan(_ recognizer: UIPanGestureRecognizer) {
    let location = recognizer.location(in: self)
    switch recognizer.state {
    case .began:
      // The pan reports no translation at .began, so the direction comes from where the finger first touched.
      var dragX = location.x - touchDownX
      if abs(dragX) < 0.5 { dragX = recognizer.velocity(in: self).x }
      activeThumb = pickThumb(downX: touchDownX, dragX: dragX)
      dragging = true
      if haptics { feedback.prepare() }
      setPressed(activeThumb, true)
      move(to: location.x)
    case .changed:
      move(to: location.x)
    case .ended, .cancelled, .failed:
      guard dragging else { return }
      setPressed(activeThumb, false)
      dragging = false
      activeThumb = -1
      emit(onValueChangeEnd)
    default:
      break
    }
  }

  @objc private func handleTap(_ recognizer: UITapGestureRecognizer) {
    guard recognizer.state == .ended else { return }
    let target = position(at: recognizer.location(in: self).x)
    let active: Int
    if positions.count == 1 {
      active = 0
    } else {
      let d0 = abs(target - positions[0])
      let d1 = abs(target - positions[1])
      if abs(d0 - d1) > ZSSliderEngine.eps {
        active = d0 < d1 ? 0 : 1
      } else if target < positions[0] - ZSSliderEngine.eps {
        active = 0
      } else if target > positions[1] + ZSSliderEngine.eps {
        active = 1
      } else {
        active = -1
      }
    }
    if active >= 0 {
      if haptics { feedback.prepare() }
      activeThumb = active
      move(to: recognizer.location(in: self).x)
      activeThumb = -1
    }
    emit(onValueChangeEnd)
  }

  /// Nearest thumb; when both are under the finger, the first movement decides (towards the start = start thumb).
  private func pickThumb(downX: CGFloat, dragX: CGFloat) -> Int {
    if positions.count == 1 { return 0 }
    let d0 = abs(downX - center(of: positions[0]))
    let d1 = abs(downX - center(of: positions[1]))
    if (d0 <= Self.hitRadius && d1 <= Self.hitRadius) || abs(d0 - d1) < 0.5 {
      let towardStart = rtl ? dragX > 0 : dragX < 0
      return towardStart ? 0 : 1
    }
    return d0 < d1 ? 0 : 1
  }

  private func move(to x: CGFloat) {
    guard activeThumb >= 0 else { return }
    let before = positions
    let (next, nowActive) = engine.move(before, active: activeThumb, raw: position(at: x))
    guard next != before else { return }
    if haptics && engine.stopIndex(of: before[activeThumb]) != engine.stopIndex(of: next[nowActive]) {
      feedback.selectionChanged()
      feedback.prepare()
    }
    positions = next
    if nowActive != activeThumb && dragging {
      setPressed(activeThumb, false)
      setPressed(nowActive, true)
    }
    activeThumb = nowActive
    refreshValues()
    layoutTrack()
    emit(onValueChange)
  }

  private func setPressed(_ thumb: Int, _ pressed: Bool) {
    guard thumb >= 0 && thumb < thumbViews.count else { return }
    let view = thumbViews[thumb]
    UIView.animate(withDuration: 0.25, delay: 0, usingSpringWithDamping: 0.8, initialSpringVelocity: 0, options: [.beginFromCurrentState, .allowUserInteraction]) {
      view.transform = pressed ? CGAffineTransform(scaleX: Self.pressedScale, y: Self.pressedScale) : .identity
    }
  }

  // MARK: - Accessibility

  override var accessibilityElements: [Any]? {
    get { elements }
    set {}
  }

  private func text(for thumb: Int) -> String? {
    guard thumb < positions.count else { return nil }
    let position = positions[thumb]
    if let index = engine.config.a11yStops.firstIndex(where: { abs($0 - position) <= ZSSliderEngine.eps }), index < a11yTexts.count {
      return a11yTexts[index]
    }
    return thumb < thumbTexts.count ? thumbTexts[thumb] : nil
  }

  private func refreshValues() {
    for (index, element) in elements.enumerated() {
      element.accessibilityValue = text(for: index)
    }
  }

  private func adjust(thumb: Int, direction: Int) {
    guard enabled, let next = engine.adjust(positions, thumb: thumb, direction: direction) else { return }
    positions = next
    refreshValues()
    layoutTrack()
    emit(onValueChange)
    emit(onValueChangeEnd)
  }

  private func emit(_ dispatcher: EventDispatcher) {
    dispatcher(["positions": positions, "stopIndices": positions.map { engine.stopIndex(of: $0) }])
  }
}
