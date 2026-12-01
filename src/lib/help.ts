/**
 * The answer of the message "help": what the instance answers and which states an agent uses, written for an AI
 * agent (e.g. ioBroker.pi-agent, or the MCP server with `send_to`) and for script authors.
 * Keep it in sync with `onMessage` in awtrix-ng.ts.
 */

/** The commands `onMessage` answers. write: true if the command has an effect on the device */
export const COMMANDS: { command: string; write: boolean }[] = [
    { command: 'help', write: false },
    { command: 'notification', write: true },
    { command: 'audio', write: true },
    { command: 'sendNotification', write: true },
    { command: 'getBackgroundEffects', write: false },
    { command: 'getIcons', write: false },
];

export const HELP = `ioBroker.awtrix-ng: controls an Awtrix NG pixel clock (e.g. Ulanzi TC001 / TC002, 32 x 8 pixels) over HTTP, one
instance per device. The clock shows apps in turn. An agent can show a one-time notification with text, icon and
sound, play sounds (stored files, melodies, radio), and switch the display, its brightness, the mood light and the
three indicator LEDs by states.

Commands (sendTo awtrix-ng.0); answer {error: null, data} (data = the answer of the device) or {error}, e.g.
"API is not connected (device offline ?)" while the device is not reachable:
- notification {text, ...options}: shows the text once, then the apps go on. Every option is passed to the firmware
  (POST /api/v1/notifications, see https://blueforcer.github.io/awtrix-ng/reference/payload/), the main ones: text,
  icon (icon ID or name of an icon file on the device, see getIcons), textColor ("#RRGGBB"), durationMs (ms),
  repeat (how often the text scrolls), hold (true: stays until dismissed with the middle button or the state
  notification.dismiss), stack (false: replaces the current notification at once; default true: queued), wakeup
  (true: shown even while the display is off), sound (like the message of audio, without station), effect (a name
  of getBackgroundEffects), progress (0-100), name (identifier). Options with null are left out, repeat and
  durationMs <= 0 too.
- audio: plays a sound in the group alert. The message is a stored name (string, without extension: an MP3 file,
  else a melody), or an object with exactly one source: {file}, {rtttl: "beep:d=4,o=5,b=120:c,e,g"}, {song},
  {speech}, {track} or {station} (internet radio: station name, index or stream URL), optionally loop (true),
  or a list of 1-4 alternatives (the device plays the first one it can). Which sources work depends on the device.
- getBackgroundEffects {}: the names of the effects [{value, label}], made for the settings.
- getIcons {}: the icons stored on the device [{value, label}].
A message of the wrong type answers {error: "Incomplete message"}, one without message {error: "Invalid message"}.

States (awtrix-ng.0.*), written with ack false:
- notification.dismiss (true): removes a notification that is held.
- display.power (true / false), display.overlay (none, drizzle, frost, rain, snow, storm, thunder).
- settings.brightness.brightness (0-255), settings.brightness.autoBrightness (true / false),
  settings.audio.volume / radioVolume / appVolume / alertVolume (0-100). Other settings.* map device settings.
- display.moodlight.active, brightness, color ("#RRGGBB"): the whole matrix as a light.
- indicator.1.* to indicator.3.*: active, color ("#RRGGBB"), blink or fade (interval in ms): the indicator LEDs.
- apps.next, apps.prev (true); apps.<name>.activate (true): shows that app now; apps.<name>.enabled (false hides
  it), apps.<name>.slot (position in the loop, 0 = first).
- audio.radio.<station>.playing, audio.mp3.<file>.playing (true / false), audio.melody.<melody>.play (true),
  audio.radio.stop, audio.mp3.stop, audio.melody.stop (true): only if the device supports it.
- device.reboot (true), device.firmware.checkUpdate / install (true), device.sleep (seconds): only on the user's
  request.
- read-only: info.connection, sensor.temp, sensor.humidity, sensor.lux, display.brightness, device.battery,
  device.firmware.available, device.firmware.latestVersion, display.content (screen as SVG, if enabled).

How to talk to the user:
- Each device is an instance (awtrix-ng.0, awtrix-ng.1 ...). If there are several and the user names none, ask
  which one; do not guess.
- Show notifications and play sounds only on the user's request; sounds at night (about 22:00 to 07:00) and a high
  volume only when the user asks for it explicitly. Use hold only when the text has to stay.
- Keep texts short: longer texts scroll.
- device.reboot, device.firmware.install, device.sleep and the settings change the device: only on the user's
  request.`;
