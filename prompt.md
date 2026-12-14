How I want us to build it
Don't run all twelve prompts at once. Follow this sequence:
1. Planning and architecture
   
   Run Prompts 1 and 2. Review the architecture and visual design before coding.
2. Foundation
   
   Run Prompts 3 and 4. Get authentication, database and dashboard working.
3. Core functionality
   
   Run Prompts 5, 6 and 7. This gives us the actual content-generation product.
4. Automation
   
   Run Prompts 8 and 9. Connect background jobs and YouTube.
5. Finishing
   
   Run Prompts 10, 11 and 12.
   
   
   # YouTube Creator Publishing Platform — AI Development Prompt Pack

## Project overview

Build a multi-user, invite-only YouTube Community content generation and publishing platform.

The application allows users to register through invitations, connect their YouTube channels, define content strategies, automatically generate posts using AI, review generated posts and publish approved content.

The application should be simple to operate but properly engineered.

### Core product requirements

- Invite-only registration.
- Email verification.
- Pseudonymous accounts: real names are not required.
- Multiple users with isolated data.
- Users can connect their own YouTube channels.
- Users can save content strategies and instructions.
- AI automatically generates content based on saved instructions.
- Users can review, edit, approve or reject generated posts.
- Users can configure generation frequency.
- Users can provide channel handles to mention.
- Users can define hashtags and other content requirements.
- Approved posts can be published automatically when official YouTube API access is available.
- Manual publishing fallback when API access is unavailable.

### Technology stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui where appropriate
- Neon PostgreSQL
- Prisma ORM
- Auth.js or Clerk for authentication
- Inngest for background jobs
- Gemini API for content generation
- YouTube Data API for authorized channel integration
- Vercel for deployment

Use Yarn as the package manager.

Do not introduce unnecessary infrastructure or services.

---

# PROMPT 1 — PROJECT ARCHITECTURE AND PLANNING

Act as a senior full-stack software architect.

Before writing implementation code, inspect the existing project and produce a technical implementation plan.

The application is a multi-user YouTube Community content generation and publishing platform.

Users should be able to:

1. Register through invitations.
2. Verify their email.
3. Connect their YouTube channels.
4. Create and manage content strategies.
5. Configure automated content generation.
6. Receive generated posts in a review queue.
7. Edit, approve or reject posts.
8. Publish approved posts through the available publishing method.

Architecture requirements:

- Next.js App Router.
- TypeScript.
- Neon PostgreSQL.
- Prisma.
- Authentication with email verification.
- Inngest for background jobs.
- Gemini API for generation.
- YouTube OAuth and Data API integration.

Produce:

1. Application architecture.
2. Folder structure.
3. Database entity relationships.
4. Authentication flow.
5. YouTube connection flow.
6. Content generation flow.
7. Approval workflow.
8. Background scheduling architecture.
9. Publishing architecture.
10. Environment variables.
11. External service setup instructions.
12. Deployment plan.

Important constraints:

- Every user's data must be isolated.
- Users must only access their own channels, strategies and posts.
- Never expose API keys or OAuth secrets in client-side code.
- Never publish a post without explicit user approval.
- Background jobs must not depend on the dashboard being open.
- Implement retry handling and duplicate-publishing protection.
- Do not invent access to YouTube API features that are not available to the project.

Do not start implementing the application until the architecture and implementation plan are documented.

---

# PROMPT 2 — DESIGN SYSTEM AND VISUAL IDENTITY

Act as an award-winning product designer and frontend design engineer.

Design a premium creator operations platform.

The design direction is:

DARK EDITORIAL × CREATIVE CONTROL ROOM × FUTURISTIC PRODUCTIVITY.

The interface should feel like a sophisticated creative tool rather than a generic SaaS dashboard.

## Visual identity

Primary background:
- Deep charcoal / near-black.

Surface:
- Slightly lighter charcoal panels.

Primary accent:
- Electric lime.

Secondary accent:
- Muted warm grey.

Typography:
- Use a bold editorial display font for major headings.
- Use a highly readable sans-serif for interface text.
- Use monospaced typography selectively for technical metadata and status information.

## Design principles

1. Avoid generic AI-generated dashboard aesthetics.
2. Avoid excessive gradients.
3. Avoid excessive rounded cards.
4. Avoid unnecessary decorative icons.
5. Avoid oversized empty dashboard cards.
6. Avoid excessive use of borders.
7. Use whitespace intentionally.
8. Use strong typography and clear visual hierarchy.
9. Use asymmetrical layouts where appropriate.
10. Make important actions visually obvious.

## Interface personality

The product should feel:
- Intelligent.
- Creative.
- Confident.
- Modern.
- Slightly experimental.
- Professional.

## Motion

Use Framer Motion only where it adds value.

Implement:
- Smooth page transitions.
- Subtle hover interactions.
- Animated status indicators.
- Polished modal transitions.
- Smooth sidebar interactions.
- Small feedback animations after actions.

Animations must not interfere with usability.

## Responsive design

The application must work on:
- Desktop.
- Laptop.
- Tablet.
- Mobile.

Design desktop first, then adapt carefully for smaller screens.

Before implementing pages, establish:
- Color tokens.
- Typography system.
- Spacing scale.
- Border and radius system.
- Button variants.
- Input styles.
- Modal styles.
- Navigation styles.
- Empty states.
- Loading states.
- Error states.

Create a consistent design system before building the application pages.

---

# PROMPT 3 — DATABASE AND AUTHENTICATION

Implement the database and authentication system.

Use Neon PostgreSQL with Prisma.

Create the following entities, adjusting fields where technically necessary:

## User
- id
- username
- email
- emailVerified
- passwordHash or provider account reference
- role
- createdAt
- updatedAt

## Invitation
- id
- email
- tokenHash
- invitedBy
- expiresAt
- acceptedAt
- createdAt

## Channel
- id
- userId
- youtubeChannelId
- channelName
- channelHandle
- accessToken (securely stored)
- refreshToken (securely stored)
- tokenExpiresAt
- connectedAt

## ContentStrategy
- id
- userId
- name
- description
- instructions
- tone
- hashtags
- mentions
- generationFrequency
- isActive
- createdAt
- updatedAt

## Post
- id
- userId
- channelId
- strategyId
- content
- status
- scheduledAt
- approvedAt
- publishedAt
- youtubePostId
- errorMessage
- createdAt
- updatedAt

Add any necessary supporting entities for generation history, OAuth state, publishing attempts and invitation management.

Requirements:

- Create appropriate indexes.
- Use foreign keys.
- Enforce user ownership.
- Prevent duplicate invitation redemption.
- Store OAuth credentials securely.
- Never expose tokens through API responses.
- Implement database migrations.
- Add seed data only for development.

Authentication:

- Invite-only registration.
- Email verification.
- Login and logout.
- Password reset.
- Session management.
- Protected application routes.
- Admin-controlled invitation creation.

Do not allow public self-registration.

---

# PROMPT 4 — APPLICATION SHELL AND NAVIGATION

Build the main authenticated application interface.

Navigation:

1. Overview
2. Content Strategies
3. Post Generator
4. Review Queue
5. Publishing Schedule
6. Connected Channels
7. Settings

Include:
- Responsive sidebar.
- User account menu.
- Current channel selector.
- Notifications.
- Page titles and contextual actions.

The overview should show:

- Connected channels.
- Posts generated.
- Posts awaiting approval.
- Approved posts awaiting publication.
- Recently published posts.
- Upcoming scheduled posts.

Avoid filling the dashboard with meaningless statistics.

Every displayed statistic must come from real database data.

Create useful empty states for new users.

---

# PROMPT 5 — CONTENT STRATEGY MANAGEMENT

Build the content strategy management feature.

Users must be able to create multiple content strategies.

Each strategy should support:

- Strategy name.
- Description.
- Content instructions.
- Preferred tone.
- Content categories.
- Hashtags.
- Channel handles to mention.
- Generation frequency.
- Active/inactive status.
- Associated YouTube channel.

Allow users to edit, duplicate, pause and delete strategies.

Users should be able to provide both:
- General saved instructions.
- Additional instructions for an individual generation.

The generation system should combine these instructions without losing their intended meaning.

Do not invent channel handles or randomly select accounts to mention.

Only use handles supplied by the user.

---

# PROMPT 6 — AI CONTENT GENERATION

Implement AI-powered YouTube Community post generation using Gemini.

The AI should follow the user's saved content strategy.

Generation must support:
- Different post styles.
- Different topics.
- User-provided instructions.
- Hashtags.
- User-provided channel mentions.
- Appropriate formatting.
- Natural language.
- Avoiding repetitive content.

The system must:

1. Load the user's active strategy.
2. Load the associated channel information.
3. Load any additional generation instructions.
4. Send the appropriate prompt to Gemini.
5. Validate the generated response.
6. Save the generated post.
7. Add it to the review queue.

Generated content must never be published automatically without approval.

Store generation metadata where useful.

Implement:
- API error handling.
- Generation status.
- Retry handling for temporary errors.
- Clear user-facing error messages.
- Usage tracking.

Do not generate content indefinitely or without respecting the configured generation frequency.

---

# PROMPT 7 — REVIEW AND APPROVAL QUEUE

Build the post review interface.

Each generated post should appear in a review queue.

Users must be able to:

- Preview posts.
- Edit content.
- Approve posts.
- Reject posts.
- Delete posts.
- Select a publishing date and time.
- See the associated channel.
- See the strategy that generated the post.

Post statuses:

- Draft
- Pending review
- Approved
- Scheduled
- Publishing
- Published
- Rejected
- Failed

Important:

Approval must be explicit.

A generated post must never become publishable simply because it was generated successfully.

Store the approval timestamp.

The backend must verify approval before every publishing attempt.

---

# PROMPT 8 — BACKGROUND JOBS AND SCHEDULING

Implement background processing using Inngest.

Background tasks should include:

1. Scheduled content generation.
2. Processing active content strategies.
3. Checking approved posts awaiting publication.
4. Publishing eligible posts when supported.
5. Retrying temporary failures.
6. Recording job results.

The system must continue working when users close their browsers.

Use database records as the source of truth.

Important:

- Respect each user's configured generation frequency.
- Respect publishing times.
- Never publish unapproved posts.
- Prevent duplicate publishing.
- Handle expired OAuth tokens.
- Log failures.
- Implement safe retry behavior.

Do not create unnecessary background jobs.

---

# PROMPT 9 — YOUTUBE INTEGRATION

Implement official YouTube OAuth integration.

Users must be able to:

1. Connect a YouTube account.
2. Authorize the required permissions.
3. Retrieve their channel information.
4. View connected channels.
5. Disconnect channels.

Publishing:

Use the official YouTube Community Posts API only where the project has access.

Before attempting publication:
- Verify channel connection.
- Verify OAuth token validity.
- Verify explicit post approval.
- Verify publishing eligibility.
- Verify post content.

If the API is unavailable to the project:

Implement a manual publishing fallback.

The fallback should:
- Display the approved content.
- Allow copying the post.
- Clearly show the associated channel.
- Mark the post as manually published only after user confirmation.

Never pretend a post was published successfully when YouTube has not confirmed it.

Do not use unofficial endpoints or browser automation to bypass YouTube restrictions.

---

# PROMPT 10 — SETTINGS AND USER MANAGEMENT

Implement account settings.

Users should be able to manage:

- Username.
- Email.
- Password.
- Connected channels.
- Notification preferences.
- Content generation preferences.
- Time zone.
- Account deletion.

Implement an invitation management interface for authorized administrators.

Administrators should be able to:
- Create invitations.
- View invitation status.
- Revoke unused invitations.
- View registered users.
- Suspend accounts when necessary.

Do not allow ordinary users to access administrative functionality.

---

# PROMPT 11 — TESTING AND SECURITY AUDIT

Act as a senior QA engineer and application security reviewer.

Audit the entire application.

Test:

- Registration restrictions.
- Invitation validation.
- Email verification.
- Authentication.
- Authorization.
- User data isolation.
- Channel connection.
- OAuth token handling.
- Content generation.
- Review workflow.
- Approval enforcement.
- Background scheduling.
- Publishing retries.
- Duplicate publishing prevention.
- Error handling.
- Responsive layouts.

Pay special attention to:

1. Whether one user can access another user's data.
2. Whether an unapproved post can be published.
3. Whether background jobs can publish the same post twice.
4. Whether secrets are exposed.
5. Whether expired OAuth tokens are handled properly.
6. Whether failed jobs can recover safely.

Fix confirmed issues.

Do not claim that a feature works unless it has been tested.

Provide a final report showing:
- Issues found.
- Issues fixed.
- Remaining limitations.
- Tests passed.
- Tests failed.

---

# PROMPT 12 — FINAL PRODUCTION READINESS

Prepare the application for production deployment.

Check:

- Production environment variables.
- Neon connection configuration.
- Prisma migrations.
- Authentication configuration.
- Email delivery.
- Gemini API configuration.
- Inngest deployment and event configuration.
- YouTube OAuth credentials.
- Vercel deployment.
- Error logging.
- Database backups and recovery plan.
- Privacy policy.
- Terms of service.

Verify that all production integrations are configured.

Do not use fake credentials or pretend integrations are active.

Produce a clear deployment checklist and list every manual setup step the developer must complete.
