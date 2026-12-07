package kr.co.studio0610.zsui

import android.annotation.SuppressLint
import android.content.Context
import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.ViewGroup
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.interaction.DragInteraction
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsDraggedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.absoluteOffset
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.AbsoluteAlignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.testTag
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.viewevent.ViewEventCallback
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

data class ZSSliderColors(
  @Field val activeTrack: Int? = null,
  @Field val inactiveTrack: Int? = null,
  @Field val thumb: Int? = null,
  @Field val activeTick: Int? = null,
  @Field val inactiveTick: Int? = null,
) : Record

/** Everything the gesture and drawing code reads, taken together on each props update. */
internal data class SliderConfig(
  val thumbCount: Int = 1,
  val stops: List<Float> = emptyList(),
  val stopValues: List<Double> = emptyList(),
  val min: Double = 0.0,
  val max: Double = 1.0,
  val limitLow: Float = 0f,
  val limitHigh: Float = 1f,
  val minDistance: Double = 0.0,
  val allowCross: Boolean = false,
  val haptics: Boolean = false,
  val enabled: Boolean = true,
  val rtl: Boolean = false,
  val colors: ZSSliderColors? = null,
  val a11yStops: List<Float> = emptyList(),
  val a11yTexts: List<String> = emptyList(),
  val thumbTexts: List<String> = emptyList(),
  val thumbLabels: List<String> = emptyList(),
  val thumbTestIDs: List<String> = emptyList(),
)

/**
 * The thumb rules of ZSSlider / ZSRangeSlider, in track positions (0 at the start, 1 at the end).
 * Mirrors src/ui/ZSSlider/scale.ts and ios/ZSSliderView.swift: change all three together.
 */
internal class SliderEngine(private val c: SliderConfig) {
  private val discrete = c.stops.isNotEmpty()

  private fun allowedStops(): List<Float> = c.stops.filter { it >= c.limitLow - EPS && it <= c.limitHigh + EPS }

  fun nearestStopIndex(position: Float): Int {
    var best = -1
    var bestDistance = Float.MAX_VALUE
    c.stops.forEachIndexed { index, stop ->
      if (stop < c.limitLow - EPS || stop > c.limitHigh + EPS) return@forEachIndexed
      val distance = abs(stop - position)
      if (distance < bestDistance - EPS) {
        best = index
        bestDistance = distance
      }
    }
    if (best >= 0) return best
    c.stops.forEachIndexed { index, stop ->
      val distance = abs(stop - position)
      if (distance < bestDistance - EPS) {
        best = index
        bestDistance = distance
      }
    }
    return best
  }

  /** Index of the stop at `position`, or -1 when continuous. */
  fun stopIndexOf(position: Float): Int = if (discrete) nearestStopIndex(position) else -1

  fun snap(position: Float): Float {
    val clamped = position.coerceIn(c.limitLow, c.limitHigh)
    return if (discrete) c.stops[nearestStopIndex(clamped)] else clamped
  }

  private fun valueAt(position: Float): Double =
    if (discrete) c.stopValues.getOrElse(nearestStopIndex(position)) { c.min } else c.min + position.coerceIn(0f, 1f) * (c.max - c.min)

  private fun linearPosition(value: Double): Float {
    val span = c.max - c.min
    return if (span > 0) ((value - c.min) / span).toFloat().coerceIn(0f, 1f) else 0f
  }

  fun maxStartFor(endPosition: Float): Float? {
    val endValue = valueAt(endPosition)
    if (discrete) {
      return allowedStops().lastOrNull { it <= endPosition + EPS && endValue - valueAt(it) >= c.minDistance - EPS }
    }
    val position = min(linearPosition(endValue - c.minDistance), endPosition)
    return if (position < c.limitLow - EPS) null else max(position, c.limitLow)
  }

  fun minEndFor(startPosition: Float): Float? {
    val startValue = valueAt(startPosition)
    if (discrete) {
      return allowedStops().firstOrNull { it >= startPosition - EPS && valueAt(it) - startValue >= c.minDistance - EPS }
    }
    val position = max(linearPosition(startValue + c.minDistance), startPosition)
    return if (position > c.limitHigh + EPS) null else min(position, c.limitHigh)
  }

  private fun bounded(positions: List<Float>, thumb: Int, position: Float): Float {
    if (positions.size == 1) return position
    return if (thumb == 0) {
      val limit = maxStartFor(positions[1]) ?: return positions[0]
      min(position, limit)
    } else {
      val limit = minEndFor(positions[0]) ?: return positions[1]
      max(position, limit)
    }
  }

  /** Moves `active` towards `raw`. Returns the new positions and the moving thumb, which changes when it crosses. */
  fun move(positions: List<Float>, active: Int, raw: Float): Pair<List<Float>, Int> {
    val position = snap(raw)
    if (positions.size == 1) return listOf(position) to 0
    if (c.allowCross && c.minDistance <= 0) {
      val moved = positions.toMutableList().also { it[active] = position }
      return if (moved[0] > moved[1] + EPS) listOf(moved[1], moved[0]) to 1 - active else moved to active
    }
    return positions.toMutableList().also { it[active] = bounded(positions, active, position) } to active
  }

  /** One screen reader step on `thumb` (+1 towards the end). Never crosses. Returns null when nothing moves. */
  fun adjust(positions: List<Float>, thumb: Int, direction: Int): List<Float>? {
    val current = positions[thumb]
    val target = if (direction > 0) c.a11yStops.firstOrNull { it > current + EPS } else c.a11yStops.lastOrNull { it < current - EPS }
    target ?: return null
    val next = bounded(positions, thumb, target)
    if (abs(next - current) <= EPS) return null
    return positions.toMutableList().also { it[thumb] = next }
  }

  companion object {
    const val EPS = 1e-6f
  }
}

@SuppressLint("ViewConstructor")
class ZSSliderView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true

  private val onValueChange by EventDispatcher<Map<String, Any>>()
  private val onValueChangeEnd by EventDispatcher<Map<String, Any>>()

  var thumbCount = 1
  var positionsProp: List<Double> = listOf(0.0)
  var stops: List<Double> = emptyList()
  var stopValues: List<Double> = emptyList()
  var min = 0.0
  var max = 1.0
  var limits: List<Double> = listOf(0.0, 1.0)
  var minDistance = 0.0
  var allowCross = false
  var haptics = false
  var sliderEnabled = true
  var rtl = false
  var colors: ZSSliderColors? = null
  var a11yStops: List<Double> = emptyList()
  var a11yTexts: List<String> = emptyList()
  var thumbTexts: List<String> = emptyList()
  var thumbLabels: List<String> = emptyList()
  var thumbTestIDs: List<String> = emptyList()

  private var config by mutableStateOf(SliderConfig())
  private var engine = SliderEngine(SliderConfig())
  private var positions by mutableStateOf(listOf(0f))
  /** While a finger drags, the native positions lead and props from JS only refresh texts and colors. */
  private var dragging = false
  private val interactions = listOf(MutableInteractionSource(), MutableInteractionSource())

  private val composeView =
    ComposeView(context).apply {
      setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnDetachedFromWindowOrReleasedFromPool)
      setContent { SliderContent() }
    }

  init {
    addView(composeView, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
  }

  // Compose can only measure once attached to a window (it needs the window recomposer), as in ZSTabBarView.
  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    requestLayout()
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val width = MeasureSpec.getSize(widthMeasureSpec)
    val height = MeasureSpec.getSize(heightMeasureSpec)
    setMeasuredDimension(width, height)
    if (!isAttachedToWindow) return
    composeView.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    if (!isAttachedToWindow) return
    composeView.layout(0, 0, r - l, b - t)
  }

  fun applyProps() {
    val count = if (thumbCount == 2) 2 else 1
    val next =
      SliderConfig(
        thumbCount = count,
        stops = stops.map { it.toFloat() },
        stopValues = stopValues,
        min = min,
        max = max,
        limitLow = limits.getOrElse(0) { 0.0 }.toFloat(),
        limitHigh = limits.getOrElse(1) { 1.0 }.toFloat(),
        minDistance = minDistance,
        allowCross = allowCross,
        haptics = haptics,
        enabled = sliderEnabled,
        rtl = rtl,
        colors = colors,
        a11yStops = a11yStops.map { it.toFloat() },
        a11yTexts = a11yTexts,
        thumbTexts = thumbTexts,
        thumbLabels = thumbLabels,
        thumbTestIDs = thumbTestIDs,
      )
    config = next
    engine = SliderEngine(next)
    if (!dragging || positions.size != count) {
      positions = List(count) { index -> positionsProp.getOrElse(index) { if (index == 0) 0.0 else 1.0 }.toFloat().coerceIn(0f, 1f) }
    }
  }

  private fun emit(dispatcher: ViewEventCallback<Map<String, Any>>, list: List<Float>) {
    dispatcher(mapOf("positions" to list.map { it.toDouble() }, "stopIndices" to list.map { engine.stopIndexOf(it) }))
  }

  private fun tick() {
    performHapticFeedback(if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) HapticFeedbackConstants.SEGMENT_FREQUENT_TICK else HapticFeedbackConstants.CLOCK_TICK)
  }

  /** Moves `active` to the position under `x`; ticks when a discrete thumb lands on another stop. */
  private fun moveTo(active: Int, x: Float, width: Float, inset: Float): Int {
    val before = positions
    val (next, nowActive) = engine.move(before, active, positionAt(x, width, inset))
    if (next != before) {
      if (config.haptics && engine.stopIndexOf(before[active]) != engine.stopIndexOf(next[nowActive])) tick()
      positions = next
      emit(onValueChange, next)
    }
    return nowActive
  }

  private fun positionAt(x: Float, width: Float, inset: Float): Float {
    val track = width - inset * 2
    if (track <= 0f) return 0f
    val fromStart = if (config.rtl) width - x else x
    return ((fromStart - inset) / track).coerceIn(0f, 1f)
  }

  private fun centerOf(position: Float, width: Float, inset: Float): Float {
    val fromStart = inset + position * (width - inset * 2)
    return if (config.rtl) width - fromStart else fromStart
  }

  /** Nearest thumb; when both are under the finger, the first movement decides (towards the start = start thumb). */
  private fun pickThumb(downX: Float, dragX: Float, width: Float, inset: Float, hitRadius: Float): Int {
    val current = positions
    if (current.size == 1) return 0
    val d0 = abs(downX - centerOf(current[0], width, inset))
    val d1 = abs(downX - centerOf(current[1], width, inset))
    if ((d0 <= hitRadius && d1 <= hitRadius) || abs(d0 - d1) < 0.5f) {
      val towardStart = if (config.rtl) dragX > 0 else dragX < 0
      return if (towardStart) 0 else 1
    }
    return if (d0 < d1) 0 else 1
  }

  /** A tap moves the nearer thumb there. On overlapped thumbs the side of the tap decides. */
  private fun tap(x: Float, width: Float, inset: Float) {
    val current = positions
    val target = positionAt(x, width, inset)
    val active =
      if (current.size == 1) {
        0
      } else {
        val d0 = abs(target - current[0])
        val d1 = abs(target - current[1])
        when {
          abs(d0 - d1) > SliderEngine.EPS -> if (d0 < d1) 0 else 1
          target < current[0] - SliderEngine.EPS -> 0
          target > current[1] + SliderEngine.EPS -> 1
          else -> -1
        }
      }
    if (active >= 0) moveTo(active, x, width, inset)
    emit(onValueChangeEnd, positions)
  }

  private suspend fun PointerInputScope.handleGestures() {
    awaitEachGesture {
      val down = awaitFirstDown(requireUnconsumed = false)
      if (!config.enabled) return@awaitEachGesture
      // Keep a horizontal pager from taking the drag; given back as soon as the finger goes vertical.
      parent?.requestDisallowInterceptTouchEvent(true)
      val slop = viewConfiguration.touchSlop
      val width = size.width.toFloat()
      val inset = TRACK_INSET.toPx()
      val hitRadius = HIT_RADIUS.toPx()
      var totalX = 0f
      var totalY = 0f
      var active = -1
      var abandoned = false
      var interaction: DragInteraction.Start? = null

      fun startInteraction(thumb: Int) {
        val start = DragInteraction.Start()
        interactions[thumb].tryEmit(start)
        interaction = start
      }

      fun stopInteraction(thumb: Int) {
        interaction?.let { interactions[thumb].tryEmit(DragInteraction.Stop(it)) }
        interaction = null
      }

      try {
        while (true) {
          val event = awaitPointerEvent()
          val change = event.changes.firstOrNull { it.id == down.id } ?: break
          if (!change.pressed) {
            // A parent that took over sends an already consumed release: that is no tap.
            if (active < 0 && !abandoned && !change.isConsumed) tap(down.position.x, width, inset)
            break
          }
          if (abandoned) continue
          if (active < 0) {
            val delta = change.positionChange()
            totalX += delta.x
            totalY += delta.y
            if (abs(totalX) > slop && abs(totalX) >= abs(totalY)) {
              active = pickThumb(down.position.x, totalX, width, inset, hitRadius)
              dragging = true
              startInteraction(active)
              val moved = moveTo(active, change.position.x, width, inset)
              if (moved != active) {
                stopInteraction(active)
                startInteraction(moved)
                active = moved
              }
              change.consume()
            } else if (abs(totalY) > slop) {
              abandoned = true
              parent?.requestDisallowInterceptTouchEvent(false)
            }
          } else {
            val moved = moveTo(active, change.position.x, width, inset)
            if (moved != active) {
              stopInteraction(active)
              startInteraction(moved)
              active = moved
            }
            change.consume()
          }
        }
      } finally {
        if (active >= 0) {
          stopInteraction(active)
          dragging = false
          emit(onValueChangeEnd, positions)
        }
      }
    }
  }

  private fun adjust(thumb: Int, direction: Int) {
    if (!config.enabled) return
    val next = engine.adjust(positions, thumb, direction) ?: return
    positions = next
    emit(onValueChange, next)
    emit(onValueChangeEnd, next)
  }

  /**
   * Left edges of the screen reader targets. Two close thumbs split the space at their midpoint, the start thumb
   * taking the start side: targets with the same bounds would leave only one of them in the accessibility tree.
   * Mirrors ZSSliderView.swift.
   */
  private fun targetLefts(centers: List<Float>, target: Float): List<Float> {
    if (centers.size < 2 || abs(centers[1] - centers[0]) >= target) return centers.map { it - target / 2 }
    val mid = (centers[0] + centers[1]) / 2
    return if (config.rtl) listOf(mid, mid - target) else listOf(mid - target, mid)
  }

  private fun textFor(thumb: Int, position: Float): String {
    val c = config
    val index = c.a11yStops.indexOfFirst { abs(it - position) <= SliderEngine.EPS }
    return if (index >= 0) c.a11yTexts.getOrElse(index) { "" } else c.thumbTexts.getOrElse(thumb) { "" }
  }

  private fun color(value: Int?, fallback: Color) = value?.let { Color(it) } ?: fallback

  /**
   * Same look as the iOS view (the system slider's measures): a 6dp track across the whole width, a 36×24dp white
   * capsule thumb with a soft shadow that grows while dragged, and 2dp stop dots under the thumb centres.
   */
  @OptIn(ExperimentalComposeUiApi::class)
  @Composable
  private fun SliderContent() {
    val c = config
    val current = positions
    val activeTrack = color(c.colors?.activeTrack, Color.DarkGray)
    val inactiveTrack = color(c.colors?.inactiveTrack, Color.LightGray)
    val thumbColor = color(c.colors?.thumb, Color.White)
    val activeTick = color(c.colors?.activeTick, inactiveTrack)
    val inactiveTick = color(c.colors?.inactiveTick, activeTrack)
    BoxWithConstraints(
      modifier = Modifier.fillMaxSize().semantics { testTagsAsResourceId = true }.pointerInput(Unit) { handleGestures() },
    ) {
      val width = constraints.maxWidth.toFloat()
      val density = LocalDensity.current
      val inset = with(density) { TRACK_INSET.toPx() }
      Canvas(Modifier.fillMaxSize()) {
        val trackHeight = TRACK_HEIGHT.toPx()
        val midY = size.height / 2
        val corner = CornerRadius(trackHeight / 2)
        drawRoundRect(inactiveTrack, topLeft = Offset(0f, midY - trackHeight / 2), size = Size(width, trackHeight), cornerRadius = corner)
        val centers = current.map { centerOf(it, width, inset) }
        val (low, high) =
          when {
            centers.size == 2 -> min(centers[0], centers[1]) to max(centers[0], centers[1])
            c.rtl -> centers[0] to width
            else -> 0f to centers[0]
          }
        if (high > low) drawRoundRect(activeTrack, topLeft = Offset(low, midY - trackHeight / 2), size = Size(high - low, trackHeight), cornerRadius = corner)
        // Every stop gets a dot unless the stops crowd; the thumbs cover the dots they sit on.
        val trackWidth = width - inset * 2
        val crowded = c.stops.zipWithNext { a, b -> (b - a) * trackWidth }.any { it < TICK_MIN_GAP.toPx() }
        if (c.stops.size >= 2 && !crowded) {
          val lowStop = if (current.size == 2) current[0] else 0f
          val highStop = if (current.size == 2) current[1] else current[0]
          c.stops.forEach { stop ->
            val inside = stop >= lowStop - SliderEngine.EPS && stop <= highStop + SliderEngine.EPS
            drawCircle(if (inside) activeTick else inactiveTick, radius = TICK_DIAMETER.toPx() / 2, center = Offset(centerOf(stop, width, inset), midY))
          }
        }
      }
      val thumbWidthPx = with(density) { THUMB_WIDTH.toPx() }
      current.forEachIndexed { thumb, position ->
        val dragged by interactions[thumb].collectIsDraggedAsState()
        val scale by animateFloatAsState(if (dragged) PRESSED_SCALE else 1f, spring(dampingRatio = 0.8f), label = "thumbScale")
        val left = centerOf(position, width, inset) - thumbWidthPx / 2
        Box(
          modifier =
            Modifier
              .align(AbsoluteAlignment.CenterLeft)
              .absoluteOffset { IntOffset(left.roundToInt(), 0) }
              .zIndex(if (dragged) 1f else 0f)
              .size(THUMB_WIDTH, THUMB_HEIGHT)
              .graphicsLayer {
                scaleX = scale
                scaleY = scale
              }
              .dropShadow(THUMB_SHAPE, Shadow(radius = 6.dp, color = Color.Black.copy(alpha = 0.12f), offset = DpOffset(0.dp, 2.dp)))
              .background(thumbColor, THUMB_SHAPE),
        )
      }
      val targetPx = with(density) { A11Y_TARGET.toPx() }
      val lefts = targetLefts(current.map { centerOf(it, width, inset) }, targetPx)
      current.forEachIndexed { thumb, position ->
        val left = lefts[thumb]
        Box(
          modifier =
            Modifier
              .align(AbsoluteAlignment.CenterLeft)
              .absoluteOffset { IntOffset(left.roundToInt(), 0) }
              .zIndex(2f)
              .size(A11Y_TARGET)
              .semantics {
                contentDescription = c.thumbLabels.getOrElse(thumb) { "" }
                stateDescription = textFor(thumb, position)
                progressBarRangeInfo = ProgressBarRangeInfo(position, 0f..1f, 0)
                c.thumbTestIDs.getOrNull(thumb)?.let { testTag = it }
                if (!c.enabled) disabled()
                setProgress { target ->
                  // TalkBack asks for a target; only its direction is used so both platforms step the same way.
                  when {
                    target > position + SliderEngine.EPS -> adjust(thumb, 1)
                    target < position - SliderEngine.EPS -> adjust(thumb, -1)
                  }
                  true
                }
              },
        )
      }
    }
  }

  private companion object {
    /** Half the thumb: where thumb centres start. JS uses the same value (sliderMetrics), as does the iOS view. */
    val TRACK_INSET = 18.dp
    val TRACK_HEIGHT = 6.dp
    val THUMB_WIDTH = 36.dp
    val THUMB_HEIGHT = 24.dp
    val THUMB_SHAPE = RoundedCornerShape(12.dp)
    const val PRESSED_SCALE = 1.15f
    val TICK_DIAMETER = 2.dp
    val HIT_RADIUS = 24.dp
    val TICK_MIN_GAP = 8.dp
    val A11Y_TARGET = 48.dp
  }
}
