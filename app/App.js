// Phone app: the dice table page in a web view, plus shake to roll and a
// buzz when the dice land.

import { useEffect, useRef, useState } from 'react'
import { BackHandler, Keyboard, Linking, Platform, Settings, View } from 'react-native'
import { WebView } from 'react-native-webview'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Accelerometer } from 'expo-sensors'
import * as Haptics from 'expo-haptics'
import { buzz, testBuild } from '../modules/knob-buzz'
import html from './table-html'

// Total force in g that counts as a shake, and the quiet time after one.
const SHAKE_G = 1.8
const SHAKE_GAP_MS = 1200

export default function App () {
  return <SafeAreaProvider><Roller /></SafeAreaProvider>
}

function Roller () {
  const web = useRef(null)
  const [page, setPage] = useState(0) // counting up mounts a new WebView
  // Keep the page clear of the status bar and the gesture bar.
  const insets = useSafeAreaInsets()
  // Android draws the app under the keyboard, so make room for it here.
  const [keyboard, setKeyboard] = useState(0)
  // "Shake to roll" in Settings; the page says how it is set when it opens.
  const [shake, setShake] = useState(false)

  useEffect(() => {
    if (Platform.OS !== 'android') return
    const show = Keyboard.addListener('keyboardDidShow', e => setKeyboard(e.endCoordinates.height))
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0))
    return () => { show.remove(); hide.remove() }
  }, [])

  useEffect(() => {
    if (!shake) return
    let lastShake = 0
    Accelerometer.setUpdateInterval(60)
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const now = Date.now()
      if (Math.sqrt(x * x + y * y + z * z) < SHAKE_G || now - lastShake < SHAKE_GAP_MS) return
      lastShake = now
      web.current?.injectJavaScript('window.ggnore && window.ggnore.roll(); true')
    })
    return () => sub.remove()
  }, [shake])

  // Back closes the open panel or steps back in the intro; the page says when
  // there was nothing to close, and then the app leaves.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      web.current?.injectJavaScript('window.ReactNativeWebView.postMessage(JSON.stringify({ type: "back", handled: !!(window.ggnore && window.ggnore.back()) })); true')
      return true
    })
    return () => sub.remove()
  }, [])

  // Screenshot mode: a ggnoreroller://scene/N link (Android test builds only,
  // scripts/android-screenshots.sh) or a -ggnoreScene N launch argument
  // (iPhone Simulator, scripts/ios-screenshots.sh) shows store screenshot
  // scene N.
  const loaded = useRef(false)
  const scene = useRef(0)
  const showScene = () => {
    if (loaded.current && scene.current) web.current?.injectJavaScript(`window.ggnore && window.ggnore.scene(${scene.current}); true`)
  }
  useEffect(() => {
    const take = (url) => {
      const m = /^ggnoreroller:\/\/scene\/(\d+)/.exec(url || '')
      if (m) { scene.current = Number(m[1]); showScene() }
    }
    if (Platform.OS === 'ios' && Settings.get('ggnoreScene')) take('ggnoreroller://scene/' + Settings.get('ggnoreScene'))
    if (!testBuild) return
    Linking.getInitialURL().then(take)
    const sub = Linking.addEventListener('url', e => take(e.url))
    return () => sub.remove()
  }, [])

  function onMessage (e) {
    let msg
    try { msg = JSON.parse(e.nativeEvent.data) } catch { return }
    if (msg.type === 'open' && /^https:\/\//.test(msg.url)) return Linking.openURL(msg.url)
    if (msg.type === 'back') return msg.handled || BackHandler.exitApp()
    if (msg.type === 'shake') return setShake(msg.on)
    if (msg.type === 'tap') return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    // The FUN knob: weakest at 1 (and at Off), strongest at 11.
    if (msg.type === 'knob') return buzz(0.1 + 0.9 * Math.max(1, msg.level) / 11)
    if (msg.type === 'rolling') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    if (msg.type === 'result' && ['nat20', 'gg'].includes(msg.crit)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    else if (msg.type === 'result' && ['nat1', 'nore'].includes(msg.crit)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    else if (msg.type === 'result') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#10251a', paddingTop: insets.top, paddingBottom: keyboard + insets.bottom }}>
      <StatusBar style='light' />
      <WebView
        key={page}
        ref={web}
        source={{ html, baseUrl: 'https://ggnore-roller.local/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onLoadEnd={() => { loaded.current = true; showScene() }}
        // iOS ends the page's process while the app waits in the background, and
        // without this the screen stays black.
        onContentProcessDidTerminate={() => { loaded.current = false; setPage(n => n + 1) }}
        style={{ flex: 1, backgroundColor: '#10251a' }}
        scrollEnabled={false}
        bounces={false}
        overScrollMode='never'
        setSupportMultipleWindows={false}
        // Let the page's own sound (dice, voice lines) play; iOS otherwise keeps
        // web audio silent.
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        // The page leaves donation links out on iPhone.
        injectedJavaScriptBeforeContentLoaded={`window.ggnorePlatform = ${JSON.stringify(Platform.OS)}; true`}
      />
    </View>
  )
}
