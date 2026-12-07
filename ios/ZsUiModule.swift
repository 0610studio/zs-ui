import ExpoModulesCore
import UIKit

public class ZsUiModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ZsUi")

    Constant("viewControllerBasedStatusBarAppearance") {
      Bundle.main.object(forInfoDictionaryKey: "UIViewControllerBasedStatusBarAppearance") as? Bool ?? true
    }

    // Dynamic Island iPhones report a top safe area taller than the status bar (62 vs 54), so overlays that sit
    // right below the status bar need its own frame. UIKit state is read on the main queue, which runOnQueue(.main)
    // guarantees, so the body asserts main-actor isolation instead of hopping again.
    AsyncFunction("getStatusBarFrame") { () -> [String: Double]? in
      MainActor.assumeIsolated {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first { $0.windows.contains { $0.isKeyWindow } } ?? scenes.first
        guard let frame = scene?.statusBarManager?.statusBarFrame else {
          return nil
        }
        return ["x": Double(frame.minX), "y": Double(frame.minY), "width": Double(frame.width), "height": Double(frame.height)]
      }
    }.runOnQueue(.main)

    View(ZSWindowObserverView.self) {
      Events("onWindowLayoutChange")
    }

    View(ZSTabSidebarObserverView.self) {}

    View(ZSSheetContentView.self) {}

    View(ZSPresentationAnchorView.self) {
      Events("onDetach")
    }

    View(ZSSelectMenuView.self) {
      Events("onSelectOption")

      Prop("options") { (view: ZSSelectMenuView, options: [String]) in
        view.options = options
      }
      Prop("selectedIndex") { (view: ZSSelectMenuView, index: Int) in
        view.selectedIndex = index
      }
      Prop("placeholder") { (view: ZSSelectMenuView, placeholder: String?) in
        view.placeholder = placeholder
      }
      Prop("enabled") { (view: ZSSelectMenuView, enabled: Bool) in
        view.enabled = enabled
      }
      Prop("menuAccessibility") { (view: ZSSelectMenuView, info: [String: String]) in
        view.setAccessibility(label: info["label"], value: info["value"], hint: info["hint"])
      }
    }

    View(ZSSliderView.self) {
      Events("onValueChange", "onValueChangeEnd")

      Prop("thumbCount") { (view: ZSSliderView, value: Int) in view.thumbCount = value }
      Prop("positions") { (view: ZSSliderView, value: [Double]) in view.positionsProp = value }
      Prop("stops") { (view: ZSSliderView, value: [Double]) in view.stops = value }
      Prop("stopValues") { (view: ZSSliderView, value: [Double]) in view.stopValues = value }
      Prop("min") { (view: ZSSliderView, value: Double) in view.min = value }
      Prop("max") { (view: ZSSliderView, value: Double) in view.max = value }
      Prop("limits") { (view: ZSSliderView, value: [Double]) in view.limits = value }
      Prop("minDistance") { (view: ZSSliderView, value: Double) in view.minDistance = value }
      Prop("allowCross") { (view: ZSSliderView, value: Bool) in view.allowCross = value }
      Prop("haptics") { (view: ZSSliderView, value: Bool) in view.haptics = value }
      Prop("enabled") { (view: ZSSliderView, value: Bool) in view.enabled = value }
      Prop("rtl") { (view: ZSSliderView, value: Bool) in view.rtl = value }
      Prop("colors") { (view: ZSSliderView, value: ZSSliderColors?) in view.colors = value }
      Prop("a11yStops") { (view: ZSSliderView, value: [Double]) in view.a11yStops = value }
      Prop("a11yTexts") { (view: ZSSliderView, value: [String]) in view.a11yTexts = value }
      Prop("thumbTexts") { (view: ZSSliderView, value: [String]) in view.thumbTexts = value }
      Prop("thumbLabels") { (view: ZSSliderView, value: [String]) in view.thumbLabels = value }
      Prop("thumbTestIDs") { (view: ZSSliderView, value: [String]) in view.thumbTestIDs = value }

      OnViewDidUpdateProps { (view: ZSSliderView) in
        view.applyProps()
      }
    }

    View(ZSTopBarView.self) {
      Events("onBarLayoutChange")

      Prop("extent") { (view: ZSTopBarView, extent: Double) in
        view.extent = CGFloat(extent)
      }
    }
  }
}
