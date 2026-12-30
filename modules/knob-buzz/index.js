// buzz(strength): one short buzz, from 0 (barely there) to 1 (the strongest).
// expo-haptics has only three strengths; the knob needs ten.
import { requireNativeModule } from 'expo'

// testBuild: whether this is a debug build (Android).
export const testBuild = requireNativeModule('KnobBuzz').testBuild

export const buzz = strength => requireNativeModule('KnobBuzz').buzz(strength)
