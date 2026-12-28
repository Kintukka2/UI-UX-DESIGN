# UI-Design

Reusable UI components in plain HTML, CSS and vanilla JS, ready to drop into any website or Shopify theme.

**[Open the portfolio](index.html)**: one page to switch between every component and site below. Serve the repo root (`python3 -m http.server`) or open `index.html` directly.

## Components

| Component | Description |
| --- | --- |
| [Search bar](components/search-bar/) | A magnifier that expands into a minimal pill search field |
| [Header search](components/header-search/) | A full-width search bar that sweeps down over the header, with a quick-links panel |
| [Full-page slideshow](components/fullpage-slideshow/) | Editorial homepage: one-scroll-per-slide, shrinking logo, header colours that follow each slide |
| [Snap scroll](components/snap-scroll/) | One scroll, swipe or arrow key moves exactly one full-screen section |
| [Discount button](components/discount-button/) | Apply button with a shimmering hover, a bounce and confetti on success, and a shake on error |
| [Product turntable](components/product-turntable/) | Drag or swipe to rotate a product; a WebGL morph between a few photos |
| [Numeric text](components/numeric-text/) | Numbers that change roll only the digits that changed, up or down, in about 200ms |
| [Number roll](components/number-roll/) | Odometer-style digit strips that roll through every number in between, with per-column stagger and selectable easing |
| [Numeric text (React)](components/numeric-text-react/) | React component: changed digits roll as an odometer, with an optional motion blur that follows the digit's speed |
| [Product card](components/product-card/) | Editorial product hero: giant wordmark, a floating cut-out over a two-tone stage, colourway swatches that retint the card, and an animated Add to bag. Includes a Shopify section |
| [Product card (watch)](components/product-card-watch/) | The product card set up for a watch, in golden hour on dark stone: a champagne "ACIER" lit from the upper left, the FOSLN quartz watch standing in front, Chrome and Onyx dial swatches, a $97 sale price, a gold "Add to cart" button, and the same build-in and fly-to-cart. Includes a Shopify section |
| [Profile card](components/profile-card/) | Editorial coach profile: a giant two-line name behind a cut-out portrait, a bracketed stat on the shirt, and a split "Book a session" button |
| [Chef card](components/chef-card/) | The profile card rebranded for Dine In's Brooke Silk: gold on Dine In green, with her four awards on the jacket, her Google rating and a "Book an experience" button |
| [Animated theme toggler](components/theme-toggler/) | Light/dark switch where the new theme grows out of the button as a circle, using the View Transitions API. A plain-JS rebuild of Magic UI's React component |
| [App rating screen](components/rate-screen/) | Full-screen "How is Cloey doing?" onboarding step: five gold stars in laurels, a cheering panda, and a "Rate Cloey" button that fires the native review prompt, then becomes "I rated" with a "Not now" link |
| [Spot Me rating screen](components/spot-me-rate/) | The app rating screen rebranded for Spot Me: "Hey, bestie!!", stars in laurels, the avatar inside the crush ring, and a "Rate Spot Me" button. After the tap the heart completes the ring and pink confetti bursts out |
| [MacBook scroll](components/macbook-scroll/) | React + Motion + Tailwind: on scroll the screen ejects from a laptop and lands full-size in the viewport, the laptop drops out of focus, and the landing hits with an overshoot, a ring pulse and a sheen |
| [Product reveal](components/product-reveal/) | Product-launch hero rebuilt from Jitter's "Logo reveal" template: a running track and logo mark build, a hard cut to the CO2 shoe over red Martian ground with tracking readouts and a smeared zoom, then a white sign-off card. Pause, replay and reduced-motion support, plus a product section |
| [Acier reveal](components/acier-reveal/) | Launch hero for the FOSLN Acier quartz watch, built on Product reveal: FOSLN decodes at the centre as the minute ring ticks in; the ring lands on the dial, live hands on your local time fade in, and it dissolves into the watch; ACIER assembling in brushed steel link by link, callouts, then a dive through the black dial to the sign-off. light beams lead to the watch's crown, and scrolling or tapping it drains the sign-off into it, plus a product section |
| [Exploratory gallery](components/exploratory-gallery/) | Portfolio gallery rebuilt from Jitter's "Interactive" template: glass cards slide past a lit slot with a staggered glide, the centre card opens while the rest blur and dim, and a glass coin turns over a ticker. A demo tour loops until the visitor takes over with click, keys, swipe or wheel |
| [Animated testimonial card stack-5.0](components/animated-testimonial-card-stack-5.0/) | Testimonial card rebuilt from a second Jitter stack template: three sheets of frosted glass fan open over a sunlit photo and collapse into one card as the camera pulls back, the quote lands word by word, and the card squeezes and pops as the heart fills. Keyboard, dots, swipe, pause and a frozen-beat URL for review |
| [Animated testimonial card stack-5.5](components/animated-testimonial-card-stack-5.5/) | Testimonial hero rebuilt from Jitter's "The Stack: Testimonial" template: the camera pulls back from a sunlit studio photo, a frosted card fills in word by word, squeezes and pops as the heart lights, and later testimonials stack on top. Pause, previous/next, swipe and reduced-motion support |
| [Orbit](components/orbit/) | Feature showcase rebuilt from Jitter's "Orbit" template: seven cards fan out on the rim of a grey hub and the wheel swings about a point below the screen, one highlight at the front. Scrolling type, a turning glass coin and a glitching mark. Click, keys, drag or swipe to turn it, with Pause and reduced-motion support |
| [Blur List](components/blur-list/) | Kinetic word list rebuilt from Jitter's "List" text template: twelve words fan out on a wheel pivoting off the left edge and tick past an arrow every 0.75s, crisp at the arrow and blurring with distance, with a nudge and a light motion blur on each tick. Click, keys, scroll, drag or swipe, with Pause and reduced-motion support |
| [Hover gallery card](components/hover-gallery-card/) | daisyUI hover-gallery product card with pretty-wrapped text (no single word left on a line) and a full-width Buy Now button, spaced on an even 12px rhythm |
| [Hover 3D card](components/hover-3d-card/) | daisyUI `hover-3d` credit card: a black "Bank of Latveria" card that tilts toward the pointer with a moving glare, over a faint scalloped pattern |
| [Pricing page](components/pricing-page/) | The SimStudio pricing page, on the brand guidelines: Solo, Team and Enterprise plans with a Monthly/Yearly toggle, odometer prices, a Team seat stepper on a navy featured card, a "Custom" Enterprise card with an optional AI agent add-on, and a FAQ where only one answer is open at a time |
| [Now Playing ad](components/now-playing-ad/) | Music-led video ad template rebuilt from Jitter's free restaurant ad: eleven beat-cut shots under a working now-playing overlay, then the AVIA logo. The player really controls the ad (play, scene skip, scrub, shuffle, repeat, save). Scenes, song, cut times and logo come from one JSON config, and a Customise dialog tries your own music and clips and copies the config. Landscape, square and story layouts, with pause and reduced-motion support |
| [Bento grid](components/bento-grid/) | Magic UI's Bento Grid demo in React + Tailwind: four feature cards with animated backgrounds (a file marquee that pauses on hover, an animated notification list, an integrations beam and a calendar) in a 1–2 / 2–1 layout |
| [Rotating cards](components/rotating-cards/) | A ring of ten rainbow-tinted glass cards turning slowly in 3D, tipped back so you look down on it. Pure CSS, from Uiverse.io by ilkhoeri |
| [Persona](components/persona/) | AI Elements' Persona demo in React + Tailwind: an animated `halo` AI avatar with five tooltip buttons that switch it between Idle, Listening, Thinking, Speaking and Asleep |
| [AI Council](components/ai-council/) | A council of AI agents on one screen: halo persona orbs in their own colourways on the Rotating cards ring, a side panel to tune each member's brief, engine, lean and vote weight, a Convene demo that ends in a weighted vote, and a `window.Council` API to plug real agents in |
| [Draft Council](components/fantasy-council/) | AI Council as an ESPN fantasy basketball draft companion: nine personas (strategist, data steward, projections, value, availability, scout, schedule, sceptic, scribe), each with its own skills and data paths in the NBA-FANTASY repo, ESPN points scoring, and a copyable persona pack per member |
| [Booking story ad](components/booking-story-ad/) | A 33-second kinetic-type travel ad rebuilt from a free Jitter template, drawn live in HTML and CSS: a ball that was tracked frame by frame strikes *Limited, Costly, Generic*, swells into the brand circle, becomes the search button, rolls a date range out and turns into Reserve. It runs from search to stay to confirmation, for a fictional brand, tomaru. Pause, scrub, a transcript, a portrait layout and reduced-motion support, plus the booking UI it shows working underneath: a search bar, a keyboard date grid, a guest stepper, results and Reserve |
| [Live globe](components/live-globe/) | The Atlas "Achievements" rollout on an interactive dotted globe: beams of light fly from WiseTech Global in Sydney to each country live on Dynamics 365 and light it up, Wave 2 countries wait in dashed outline with a beam preview, and you can drag to spin, flick, or tap a country to bring it round |

## Sites

| Site | Description |
| --- | --- |
| [Dine In (baseline)](sites/dine-in-baseline/) | The untouched baseline: a plain HTML/CSS/JS rebuild of dine-in.com.au, with every page, menu, form and the shop, kept as the reference to compare component experiments against before upgrading the real site |
| [Dine In (v2)](sites/dine-in-v2/) | The working copy of the baseline, where components get added. First change: the Chef card in the homepage "Meet Chef Brooke Silk" panel |
| [Dine In (Squarespace kit)](sites/dine-in-squarespace/) | v2 as copy-and-paste Code Blocks and Code Injection for the live Squarespace site, generated by `build.py`, with the [GO-LIVE checklist](sites/dine-in-squarespace/GO-LIVE.md) |
