# **App Name**: MytelPay Lucky Spin

## Core Features:

- Real-time Employee Carousel: Display employee cards in a horizontal carousel that spins based on real-time updates from Firestore.
- VIP Remote Control: A mobile-friendly view with a prominent 'SPIN' button that triggers the carousel via Firestore updates.
- Firestore Synchronization: Utilize Firestore listeners to instantly synchronize the carousel's spinning state across the main display and VIP remote.
- Automated Winner Selection: Upon spin completion, a tool selects a random, available (non-winning) employee and updates Firestore with the winner's information. An AI tool verifies no employee wins twice.
- Dynamic Leaderboard: A real-time updating leaderboard that displays the list of winners, animated with cards 'flying' in from the carousel.
- Connection Handshake Notification: A toast notification appears on the main display when a VIP connects, confirming their readiness to spin.
- Employee Status Management: Track employee status ('available' or 'won') in Firestore to ensure uniqueness in winner selection.

## Style Guidelines:

- Primary color: MytelPay Pink (#ED008C) to align with the brand and evoke excitement.
- Background color: Deep Space Black (#121212) to create a corporate gala 'galaxy' dark mode theme.
- Accent color: Highlight Orange (#F7941D) for CTAs, the selection zone indicator, and other important highlights.
- Body and headline font: 'Inter', a grotesque-style sans-serif with a modern look.
- Minimalist icons to represent status and actions, maintaining a clean and corporate aesthetic.
- Mobile-first design for the VIP controller, ensuring ease of use on various devices. Clear separation of concerns between the display and remote views.
- Smooth, physics-based animations using Framer Motion for the carousel and winner transition to the leaderboard, enhancing user engagement.