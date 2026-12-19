import ExpoModulesCore

public class KnobBuzzModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KnobBuzz")

    Function("buzz") { (strength: Double) in
      DispatchQueue.main.async {
        UIImpactFeedbackGenerator(style: .heavy).impactOccurred(intensity: CGFloat(strength))
      }
    }
  }
}
