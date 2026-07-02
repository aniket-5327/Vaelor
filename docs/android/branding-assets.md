# Vaelor — Android Branding Assets (Icon & Splash) Workflow

Audit + the exact workflow to replace the launcher icon and native splash. This
is a **prerequisite for closed testing quality** (default assets read as
"rookie-made"), but generation is **blocked on final brand art** — see §3.

## 1. Audit — current state (default Capacitor placeholders)

Confirmed by direct pixel inspection of the committed assets:

| Asset | Location | State |
|---|---|---|
| Launcher icon | `android/app/src/main/res/mipmap-*/ic_launcher.png` (+ `_round`, `_foreground`) | ❌ Default Capacitor blue crossing-arrows mark |
| Native splash | `android/app/src/main/res/drawable*/splash.png` | ❌ Default Capacitor mark on white |
| Adaptive icon background | `android/app/src/main/res/values/ic_launcher_background.xml` | `#FFFFFF` (default white) |
| App name | `android/app/src/main/res/values/strings.xml` | ✅ `Vaelor` (already branded — only art is default) |

The launch theme (`AppTheme.NoActionBarLaunch`, `values/styles.xml`) uses
`Theme.SplashScreen` with `android:background="@drawable/splash"` — a static
window-background splash. No `@capacitor/splash-screen` plugin is installed, so
there is no runtime splash config to change; replacing the drawables is sufficient.

## 2. Recommended workflow — `@capacitor/assets`

Generates every density of icon (incl. adaptive foreground/background) and splash
from two source images, in one command. Preferred over Android Studio's Image
Asset Studio because it also handles the Capacitor splash and is repeatable.

```
# dev dependency
npm install --save-dev @capacitor/assets

# place source art (see §3), then:
npx @capacitor/assets generate --android

# refresh the native project
npx cap sync android
```

### Source art layout expected by the tool
```
assets/
  icon.png              # 1024x1024, square, full-bleed brand icon
  icon-foreground.png   # 1024x1024 adaptive foreground (safe zone ~66% centered)
  icon-background.png   # 1024x1024 adaptive background (solid/branded)
  splash.png            # 2732x2732, brand mark centered, safe margins
  splash-dark.png       # 2732x2732 dark-mode variant (Vaelor is OLED-dark → primary)
```

Notes:
- Vaelor's identity is OLED-first dark; make the splash background near-black
  (`#050505`, matching `BACKGROUND.canvas`) rather than the current white, so the
  native splash → web loading splash → app is one continuous dark surface.
- Set the adaptive background to the same brand color (not `#FFFFFF`).

## 3. BLOCKER — brand art required

Generation cannot proceed without final source art: a **1024×1024 icon** (and
ideally separate adaptive foreground/background) and a **2732×2732 splash**. The
existing `public/vaelor-logo.png` is a cropped wordmark sprite, not a square
app-icon source, so it is not directly usable. Provide the art (or approve using
a derived mark) and the §2 commands produce and wire everything.

## 4. Post-generation checklist

- [ ] `ic_launcher` / `ic_launcher_round` / `ic_launcher_foreground` replaced (all densities)
- [ ] Adaptive background color updated off `#FFFFFF`
- [ ] `drawable*/splash.png` replaced; splash background is dark (`#050505`)
- [ ] `npx cap sync android` run
- [ ] Signed build installed on device: home-screen icon + cold-start splash both show Vaelor branding
