
# Wasal App – Clickable Mobile Prototype

## Overview
A clickable mobile prototype for **Wasal**, a neighborhood community app, displayed in a phone-sized frame centered on screen. Warm community aesthetic with earthy greens, golds, and rounded cards.

## Design System
- **Primary**: Forest green (#2C5F2D) — trust, community
- **Accent**: Warm gold (#D4A843) — welcoming
- **Background**: Cream/off-white (#FAF7F2)
- **Cards**: White with soft shadows, rounded corners
- **Font**: Clean, friendly typography
- **Icons**: Lucide icons throughout

## Screens & Navigation

### 1. **Onboarding Flow** (Features 1)
- **Welcome/Splash** → phone number entry → OTP verification → success
- Clickable "Next" buttons move between steps

### 2. **Find or Join Wasal** (Features 2, 4)
- Map view showing nearby Wasals with pins
- Search bar to find by name
- Wasal detail card (name, type, member count, zone)
- "Join" button → profile form (name, type, skills) → pending approval screen
- Option to "Create New Wasal" button

### 3. **Create Wasal** (Feature 3)
- Step-by-step: select type (Mosque/Majlis/Social Center/Residential) → name → membership type → contact info → confirmation

### 4. **Home Screen** (central hub)
- Bottom tab navigation: Home, Events, Chat, Members, Profile
- Announcements feed with pinned items
- Prayer times card (for mosque-type)
- Quick actions: Help request, Events, Welfare check-in
- "I'm OK" button for welfare

### 5. **Members Directory** (Feature 5)
- Searchable member list with avatar, name, skills
- Filter by specialty (medical, religious, legal, trades)
- Member profile view → "Message" and "Ask publicly" buttons

### 6. **Events & Invitations** (Feature 7)
- Community calendar view
- Create event form (type, date, location, audience)
- Event detail with RSVP (Attending/Regrets)

### 7. **Welfare Check-In** (Feature 8)
- "I'm OK" daily button on home screen
- Admin: welfare alerts list with inactive members
- Alert detail → message member or notify neighbor

### 8. **Neighborhood Services** (Feature 9)
- Feed of help requests and giveaways
- Post new request/giveaway form
- Tool/item exchange browse view

### 9. **Media Album** (Feature 10)
- Photo/video grid gallery
- Upload with caption
- Admin: approval queue

### 10. **Chat & Messaging** (Feature 11)
- Group chat list (topic-based)
- Chat thread view with messages
- Direct message conversation

### 11. **Admin Panel** (Features 12, 13)
- Dashboard: pending requests, media queue, welfare alerts
- Member management (approve/remove)
- Announcement composer
- Poll/survey creator

### 12. **Privacy & Settings** (Feature 14)
- Profile visibility controls
- "I Have Moved Away" leave option
- Notification preferences

## Interaction Model
- All screens connected via React Router
- Bottom tab bar persists across main screens
- Back buttons and breadcrumbs for sub-flows
- Simulated data (no backend) — all state managed client-side
- Smooth transitions between screens
- Phone frame wrapper (375×812 viewport) centered on page with device bezel
