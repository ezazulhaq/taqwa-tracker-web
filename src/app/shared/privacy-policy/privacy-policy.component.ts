import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface PolicyListItem {
  label: string;
  detail: string;
  scope?: 'On-Device' | 'Account-Synced' | 'Opt-In Sensor' | 'Anonymized';
}

export interface PolicySection {
  id: string;
  number: string;
  title: string;
  takeaway: string;
  paragraphs: string[];
  items?: PolicyListItem[];
  footnote?: string;
}

@Component({
  selector: 'app-privacy-policy',
  imports: [RouterLink],
  templateUrl: './privacy-policy.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg !max-w-4xl text-left',
  },
})
export class PrivacyPolicyComponent {
  readonly lastUpdated = 'December 2026';

  readonly coreHighlights = [
    {
      title: 'Zero Ad Trackers',
      detail: 'We never sell your data or load cross-site advertising networks.',
    },
    {
      title: 'Use Without an Account',
      detail: 'Quran, Hadith, Salah, Qibla, Zakat, Tasbih, Calendar & Games save locally by default.',
    },
    {
      title: 'Opt-In Permissions',
      detail: 'GPS location, compass sensors & alerts run only when you grant access.',
    },
  ];

  readonly sections: PolicySection[] = [
    {
      id: 'overview',
      number: '01',
      title: 'Overview & Core Privacy Commitment',
      takeaway: 'In short: Taqwa Tracker respects your spiritual privacy—most worship tools stay strictly on your device unless you choose to sign in.',
      paragraphs: [
        'Welcome to Taqwa Tracker ("we", "our", or "us"). This Privacy Policy explains clearly what information our Progressive Web App (PWA) collects, what remains stored locally in your browser or device, what syncs when you create an account, and how you control your data.',
        'You can read Quran and Hadith, calculate Zakat, view Salah timings, use the Qibla compass, track Tasbih counters, explore the Islamic Calendar, and play learning games without registering an account.',
      ],
    },
    {
      id: 'account',
      number: '02',
      title: 'Account Information & Optional Cloud Sync',
      takeaway: 'In short: Account sign-in is only needed if you want cross-device sync, Zakat history backup, or AI Islamic Guidance.',
      paragraphs: [
        'When you register or sign in, we collect only the details needed to authenticate your account and sync features you enable across devices.',
      ],
      items: [
        {
          label: 'Registration Credentials',
          detail: 'Your name, email address, and encrypted password managed securely via api.thetaqwatracker.com.',
          scope: 'Account-Synced',
        },
        {
          label: 'Persistent Session Tokens',
          detail: 'Authentication tokens (access token, refresh token, session identifier, and expiration timestamp) are stored in browser localStorage so you stay signed in across browser and PWA restarts.',
          scope: 'On-Device',
        },
        {
          label: 'Synced Worship Preferences',
          detail: 'Your Hanafi or Standard madhhab calculation setting, Salah notification toggle, reading streaks, and bookmarks can sync across signed-in devices.',
          scope: 'Account-Synced',
        },
        {
          label: 'Zakat History & Contributions',
          detail: 'When signed in, saved Zakat calculation snapshots and contribution/distribution records are stored in your account ledger so you can revisit annual charity history.',
          scope: 'Account-Synced',
        },
      ],
    },
    {
      id: 'sensors',
      number: '03',
      title: 'Location, Qibla Compass Sensors & Notifications',
      takeaway: 'In short: Your coordinates and compass sensors are requested only for Salah and Qibla calculations—raw motion sensor streams never leave your device.',
      paragraphs: [
        'Taqwa Tracker uses explicit browser and OS permissions strictly to power time- and direction-sensitive worship tools.',
      ],
      items: [
        {
          label: 'Geolocation for Salah & Qibla',
          detail: 'Coordinates calculate daily prayer times, Tahajjud windows, and Qibla bearing. Latitude and longitude are sent to OpenStreetMap Nominatim only to resolve your neighborhood or city display name.',
          scope: 'Opt-In Sensor',
        },
        {
          label: 'Device Orientation & Motion Sensors',
          detail: 'The Kaaba / Qibla Compass accesses device accelerometer, gyroscope, and magnetometer events strictly inside your browser to rotate the live compass dial. Raw sensor readings are never transmitted or logged.',
          scope: 'Opt-In Sensor',
        },
        {
          label: 'Salah Alert Preferences',
          detail: 'Your choice to enable or disable prayer reminders is stored locally and synced with your account preferences when signed in.',
          scope: 'On-Device',
        },
      ],
    },
    {
      id: 'local-data',
      number: '04',
      title: 'On-Device Worship Tools, Financial & Learning Storage',
      takeaway: 'In short: Sensitive Zakat figures, Tasbih counts, bookmarks, PDF positions, and Prophet Journey progress live locally in your browser storage.',
      paragraphs: [
        'Instead of tracking cookies, Taqwa Tracker uses structured browser localStorage and temporary sessionStorage so tools respond instantly even offline.',
      ],
      items: [
        {
          label: 'Zakat Calculator Inputs & Nisab Preference',
          detail: 'Entered cash, gold, silver, investments, liabilities, and your Gold vs. Silver Nisab standard preference remain saved locally on your device unless you explicitly save/sync while signed in.',
          scope: 'On-Device',
        },
        {
          label: 'Tasbih & Custom Dhikr Counters',
          detail: 'Custom dhikr labels, target counts, current round counts, and lifetime dhikr tallies are saved strictly in localStorage.',
          scope: 'On-Device',
        },
        {
          label: 'Quran, Hadith & PDF Reader State',
          detail: 'Bookmarked verses and hadiths, daily reading streaks, Continue Reading resume checkpoints, and PDF reader theme (Day, Sepia, Night), layout, and page sync stay stored on-device.',
          scope: 'On-Device',
        },
        {
          label: 'Prophet\'s Journey & Guided Tour State',
          detail: 'Saved Prophet\'s Journey checkpoints, step-back history, completed chronicles, best wisdom scores, and interactive onboarding tour dismissal state remain solely in localStorage.',
          scope: 'On-Device',
        },
        {
          label: 'Ephemeral sessionStorage',
          detail: 'Cleared automatically when your tab closes; used exclusively for client-side captcha checks on feedback forms and safe recovery from stale cached app updates.',
          scope: 'On-Device',
        },
      ],
    },
    {
      id: 'ai-guidance',
      number: '05',
      title: 'AI Islamic Guidance & Conversation Handling',
      takeaway: 'In short: Questions sent to the Islamic Guidance assistant are processed securely for answers, and you can rename or delete chats anytime.',
      paragraphs: [
        'Accessing AI Islamic Guidance requires signing in so conversations belong securely to your account.',
      ],
      items: [
        {
          label: 'Authenticated Chat Requests',
          detail: 'Your prompts and a conversation identifier are transmitted over HTTPS to api.thetaqwatracker.com/chat/agent, where retrieval-augmented Islamic knowledge workflows (including vector search across curated sources and AI response synthesis) generate citations and answers.',
          scope: 'Account-Synced',
        },
        {
          label: 'Full Conversation Control',
          detail: 'Saved conversations can be renamed or permanently deleted by you at any time directly inside the AI Guidance drawer.',
          scope: 'Account-Synced',
        },
      ],
    },
    {
      id: 'telemetry',
      number: '06',
      title: 'Performance Telemetry (RUM) & Error Reporting',
      takeaway: 'In short: We measure anonymous page speed and crashes—never your Quran searches, Zakat figures, chat prompts, or personal identity.',
      paragraphs: [
        'We replaced third-party analytics providers with lightweight, first-party Real User Monitoring (RUM) so we can detect broken routes and slow mobile screens without third-party tracking scripts.',
      ],
      items: [
        {
          label: 'Core Web Vitals & Route Timing',
          detail: 'Collects LCP, INP, CLS, FCP, and TTFB performance scores alongside normalized route paths (any numeric IDs or UUIDs are scrubbed to /:id before leaving your browser).',
          scope: 'Anonymized',
        },
        {
          label: 'Coarse Environment Context',
          detail: 'Records screen size category (mobile, tablet, desktop), PWA display mode (standalone vs. browser), and general network speed tier (e.g., 4g).',
          scope: 'Anonymized',
        },
        {
          label: 'Capped Runtime Error Messages',
          detail: 'Captures up to 10 unexpected JavaScript/promise error summaries per session (truncated to 200 characters) to diagnose regressions.',
          scope: 'Anonymized',
        },
      ],
      footnote: 'Telemetry payloads never include form fields, Zakat numbers, search keywords, bookmarks, GPS coordinates, or authentication tokens.',
    },
    {
      id: 'third-party',
      number: '07',
      title: 'PWA Offline Caching & Trusted Services',
      takeaway: 'In short: Taqwa Tracker caches static app screens offline via Service Worker and connects only to transparent, strictly necessary services.',
      paragraphs: [
        'As an installable Progressive Web App, Taqwa Tracker uses an Angular Service Worker to cache application code, icons, and static assets locally so screens load quickly and continue working with spotty connectivity.',
      ],
      items: [
        {
          label: 'Taqwa Tracker API',
          detail: 'api.thetaqwatracker.com handles account authentication, preference sync, Zakat history, AI Guidance, and first-party RUM telemetry.',
        },
        {
          label: 'OpenStreetMap Nominatim',
          detail: 'Resolves GPS coordinates into a human-readable city/neighborhood label for Salah and Qibla.',
        },
        {
          label: 'GitHub Raw Content & CDNs',
          detail: 'Serves public Islamic Library PDF books (GitHub Raw), typography (Google Fonts), and Quranic static media resources strictly within our Content Security Policy allowlist.',
        },
      ],
    },
    {
      id: 'security',
      number: '08',
      title: 'Data Security & Retention Practices',
      takeaway: 'In short: Data is protected in transit with HTTPS and strict security policies, while local records stay on your device until you clear them.',
      paragraphs: [
        'We protect your connection and account using HTTPS encryption, hashed credentials, rate-limited authentication, strict Content Security Policy (CSP) headers, and sanitized Markdown/HTML rendering across AI responses.',
        'On-device data remains in browser storage until you clear your site data or reset within the app. Account-synced data and AI conversations remain active until you delete individual records or request account deletion.',
      ],
    },
    {
      id: 'rights',
      number: '09',
      title: 'Your Privacy Rights, Data Controls & Contact',
      takeaway: 'In short: You stay in full control—revoke browser permissions, wipe local storage, delete chats, or request account removal anytime.',
      paragraphs: [
        'You remain the owner of your worship records and personal information across Taqwa Tracker.',
      ],
      items: [
        {
          label: 'Revoke Device Permissions',
          detail: 'Turn off Location, Motion/Orientation Sensors, or Notifications anytime from your browser address bar or operating system settings.',
        },
        {
          label: 'Clear On-Device Browser Data',
          detail: 'Clear site storage in your browser settings to remove local Zakat drafts, Tasbih counts, bookmarks, streaks, and Prophet\'s Journey progress immediately.',
        },
        {
          label: 'Manage Account, Export, or Deletion Requests',
          detail: 'Review account details in Profile, delete AI chats directly in the assistant, or contact us via Feedback & Support to request a copy or full deletion of your account data.',
        },
      ],
    },
  ];

  readonly expandedIds = signal<Set<string>>(new Set(['overview']));

  readonly allExpanded = computed(
    () => this.expandedIds().size === this.sections.length
  );

  isSectionExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  toggleSection(id: string): void {
    this.expandedIds.update((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  toggleAllSections(): void {
    if (this.allExpanded()) {
      this.expandedIds.set(new Set());
    } else {
      this.expandedIds.set(new Set(this.sections.map((s) => s.id)));
    }
  }

  getScopeBadgeClass(scope?: PolicyListItem['scope']): string {
    switch (scope) {
      case 'On-Device':
        return 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30';
      case 'Account-Synced':
        return 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30';
      case 'Opt-In Sensor':
        return 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
      case 'Anonymized':
        return 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700';
      default:
        return '';
    }
  }
}
