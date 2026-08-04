/**
 * PWA Service & Dynamic Multi-Tenant Branding Engine
 * Handles dynamic web manifest generation, meta tag injection,
 * SVG icon creation, and PWA installation state tracking.
 */

export interface PWABrandingConfig {
  appName: string;
  shortName: string;
  logoUrl?: string;
  primaryColor: string;
  backgroundColor?: string;
  themeColor?: string;
  description?: string;
  isStudent?: boolean;
}

export const LIBSTACK_BRANDING: PWABrandingConfig = {
  appName: 'LibStack',
  shortName: 'LibStack',
  logoUrl: '/icon-192.jpg',
  primaryColor: '#2563eb',
  backgroundColor: '#0f172a',
  themeColor: '#2563eb',
  description: 'LibStack Digital Library Management Platform',
  isStudent: false
};

let currentManifestBlobUrl: string | null = null;

/**
 * Creates a clean SVG icon data URL using primary color and text initial
 */
export function createSvgIconDataUrl(text: string, bgColor: string): string {
  const initial = (text || 'L').trim().charAt(0).toUpperCase();
  const hexColor = bgColor || '#2563eb';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:${hexColor};stop-opacity:1" />
        <stop offset="100%" style="stop-color:${adjustColor(hexColor, -30)};stop-opacity:1" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="128" fill="url(#grad)"/>
    <circle cx="256" cy="256" r="180" fill="#ffffff" fill-opacity="0.12"/>
    <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif" font-size="240" font-weight="900" fill="#ffffff">${initial}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/**
 * Helper to adjust hex color brightness
 */
function adjustColor(color: string, amount: number): string {
  let hex = color.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  const num = parseInt(hex, 16);
  if (isNaN(num)) return '#1e40af';
  let r = (num >> 16) + amount;
  let g = ((num >> 8) & 0x00FF) + amount;
  let b = (num & 0x0000FF) + amount;
  r = Math.min(255, Math.max(0, r));
  g = Math.min(255, Math.max(0, g));
  b = Math.min(255, Math.max(0, b));
  return `#${(g | (b << 8) | (r << 16)).toString(16).padStart(6, '0')}`;
}

/**
 * Dynamically updates document title, theme-color, meta tags, favicons,
 * and builds a dynamic Blob Web Manifest for tenant-specific branding.
 */
export function applyPWABranding(config: PWABrandingConfig) {
  if (typeof window === 'undefined') return;

  const appName = config.appName || 'LibStack';
  const shortName = config.shortName || config.appName?.substring(0, 12) || 'LibStack';
  const primaryColor = config.primaryColor || '#2563eb';
  const themeColor = config.themeColor || primaryColor;
  const bgColor = config.backgroundColor || (config.isStudent ? '#f8fafc' : '#0f172a');
  
  // 1. Update Document Title
  document.title = config.isStudent ? `${appName} - Library App` : `${appName} Digital Library`;

  // 2. Update Theme Color Meta Tag
  let themeMeta = document.querySelector('meta[name="theme-color"]');
  if (!themeMeta) {
    themeMeta = document.createElement('meta');
    themeMeta.setAttribute('name', 'theme-color');
    document.head.appendChild(themeMeta);
  }
  themeMeta.setAttribute('content', themeColor);

  // 3. Update Apple Mobile Web App Title
  let appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (!appleTitleMeta) {
    appleTitleMeta = document.createElement('meta');
    appleTitleMeta.setAttribute('name', 'apple-mobile-web-app-title');
    document.head.appendChild(appleTitleMeta);
  }
  appleTitleMeta.setAttribute('content', shortName);

  // 4. Update Apple Web App Capable & Status Bar Style
  let appleCapable = document.querySelector('meta[name="apple-mobile-web-app-capable"]');
  if (!appleCapable) {
    appleCapable = document.createElement('meta');
    appleCapable.setAttribute('name', 'apple-mobile-web-app-capable');
    document.head.appendChild(appleCapable);
  }
  appleCapable.setAttribute('content', 'yes');

  let appleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (!appleStatus) {
    appleStatus = document.createElement('meta');
    appleStatus.setAttribute('name', 'apple-mobile-web-app-status-bar-style');
    document.head.appendChild(appleStatus);
  }
  appleStatus.setAttribute('content', 'default');

  // 5. Select or Generate App Icon
  const iconSrc = config.logoUrl || createSvgIconDataUrl(shortName, primaryColor);

  // Update apple-touch-icon
  let appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
  if (!appleIcon) {
    appleIcon = document.createElement('link');
    appleIcon.setAttribute('rel', 'apple-touch-icon');
    document.head.appendChild(appleIcon);
  }
  appleIcon.setAttribute('href', iconSrc);

  // Update favicon
  let favicon = document.querySelector('link[rel="icon"]');
  if (!favicon) {
    favicon = document.createElement('link');
    favicon.setAttribute('rel', 'icon');
    document.head.appendChild(favicon);
  }
  favicon.setAttribute('href', iconSrc);

  // 6. Generate Dynamic Web Manifest Blob URL
  const manifestObj = {
    id: '/',
    name: appName,
    short_name: shortName,
    description: config.description || `${appName} Mobile Application`,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: bgColor,
    theme_color: themeColor,
    icons: [
      {
        src: iconSrc,
        sizes: '192x192',
        type: iconSrc.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/png',
        purpose: 'any'
      },
      {
        src: iconSrc,
        sizes: '192x192',
        type: iconSrc.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/png',
        purpose: 'maskable'
      },
      {
        src: iconSrc,
        sizes: '512x512',
        type: iconSrc.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/png',
        purpose: 'any'
      },
      {
        src: iconSrc,
        sizes: '512x512',
        type: iconSrc.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/png',
        purpose: 'maskable'
      },
      // Include static rasterized PNGs in the manifest as required fallbacks for WebAPK generators (e.g. Android App Drawer support)
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  };

  try {
    const manifestBlob = new Blob([JSON.stringify(manifestObj, null, 2)], { type: 'application/manifest+json' });
    if (currentManifestBlobUrl) {
      URL.revokeObjectURL(currentManifestBlobUrl);
    }
    currentManifestBlobUrl = URL.createObjectURL(manifestBlob);

    let manifestLink = document.querySelector('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.setAttribute('rel', 'manifest');
      document.head.appendChild(manifestLink);
    }
    manifestLink.setAttribute('href', currentManifestBlobUrl);
  } catch (err) {
    console.warn('Failed to construct dynamic manifest blob URL:', err);
  }
}

/**
 * Returns true if the PWA is running in standalone mode (installed)
 */
export function checkIsPWAInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  
  const isStandaloneMatch = window.matchMedia('(display-mode: standalone)').matches;
  const isIOSStandalone = (window.navigator as any).standalone === true;
  const isLocalStorageMarked = localStorage.getItem('pwa_installed_v1') === 'true';

  return isStandaloneMatch || isIOSStandalone || isLocalStorageMarked;
}

/**
 * Detects if user is using iOS Device (Safari, Chrome, etc.)
 */
export function isIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(userAgent) && !((window as any).MSStream);
}

/**
 * Detailed Browser and OS Heuristic Detector
 */
export interface DeviceProfile {
  browser: 'Chrome' | 'Safari' | 'Firefox' | 'Edge' | 'Opera' | 'Other' | string;
  os: 'iOS' | 'Android' | 'Windows' | 'macOS' | 'Linux' | 'Other' | string;
  isStandalone: boolean;
}

export function getBrowserAndOS(): DeviceProfile {
  if (typeof window === 'undefined') {
    return { browser: 'Other', os: 'Other', isStandalone: false };
  }
  
  const userAgent = window.navigator.userAgent || '';
  const vendor = window.navigator.vendor || '';
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
  
  let os = 'Other';
  if (/iphone|ipad|ipod/i.test(userAgent)) {
    os = 'iOS';
  } else if (/android/i.test(userAgent)) {
    os = 'Android';
  } else if (/win/i.test(userAgent)) {
    os = 'Windows';
  } else if (/mac/i.test(userAgent)) {
    os = 'macOS';
  } else if (/linux/i.test(userAgent)) {
    os = 'Linux';
  }

  let browser = 'Other';
  if (/edg/i.test(userAgent)) {
    browser = 'Edge';
  } else if (/opr/i.test(userAgent)) {
    browser = 'Opera';
  } else if (/chrome|crios/i.test(userAgent)) {
    browser = 'Chrome';
  } else if (/firefox|fxios/i.test(userAgent)) {
    browser = 'Firefox';
  } else if (/safari/i.test(userAgent) && /apple/i.test(vendor)) {
    browser = 'Safari';
  }

  return { browser, os, isStandalone };
}

export interface PWAInstallConfig {
  cooldownHours: number;       // Hours to wait after clicking "Skip" before prompting again automatically. Set to 0 to show on every reload (for testing).
  minPageViews: number;        // Minimum page views (clicks or reloads) since last skip before showing again.
  showOnFirstLoad: boolean;    // Whether to ignore minPageViews on the very first visit.
}

export const DEFAULT_PWA_INSTALL_CONFIG: PWAInstallConfig = {
  cooldownHours: 2,           // 2 hours cooldown default
  minPageViews: 2,            // 2 page views default
  showOnFirstLoad: true
};

/**
 * Gets the current active configuration, merging defaults with any custom overrides in localStorage (for easy testing!)
 */
export function getPWAInstallConfig(): PWAInstallConfig {
  if (typeof window === 'undefined') return DEFAULT_PWA_INSTALL_CONFIG;
  
  const customCooldown = localStorage.getItem('pwa_config_cooldown_hours');
  const customViews = localStorage.getItem('pwa_config_min_page_views');
  
  return {
    cooldownHours: customCooldown !== null ? parseFloat(customCooldown) : DEFAULT_PWA_INSTALL_CONFIG.cooldownHours,
    minPageViews: customViews !== null ? parseInt(customViews, 10) : DEFAULT_PWA_INSTALL_CONFIG.minPageViews,
    showOnFirstLoad: DEFAULT_PWA_INSTALL_CONFIG.showOnFirstLoad
  };
}

/**
 * PWA Install State interface for full transparency
 */
export interface PWAState {
  isSupported: boolean;
  isInstalled: boolean;
  canPromptNatively: boolean;
  lastSkippedAt: number | null;
  skipCount: number;
  pageViews: number;
  isCooldownActive: boolean;
  cooldownHoursRemaining: number;
  browserName: string;
  osName: string;
}

// Global state holding elements
let subscribers: (() => void)[] = [];
let deferredPrompt: any = null;

export function setDeferredPromptEvent(event: any) {
  deferredPrompt = event;
  logPWAEvent('beforeinstallprompt_fired', { hasEvent: !!event });
  notifySubscribers();
}

export function getDeferredPromptEvent() {
  return deferredPrompt;
}

export function clearDeferredPromptEvent() {
  deferredPrompt = null;
  notifySubscribers();
}

export function subscribeToPWA(callback: () => void) {
  subscribers.push(callback);
  return () => {
    subscribers = subscribers.filter(sub => sub !== callback);
  };
}

function notifySubscribers() {
  subscribers.forEach(sub => {
    try { sub(); } catch (e) { console.error('Subscriber callback failed', e); }
  });
}

/**
 * Calculates current reactive PWAState
 */
export function getPWAState(): PWAState {
  if (typeof window === 'undefined') {
    return {
      isSupported: false,
      isInstalled: false,
      canPromptNatively: false,
      lastSkippedAt: null,
      skipCount: 0,
      pageViews: 0,
      isCooldownActive: false,
      cooldownHoursRemaining: 0,
      browserName: 'Other',
      osName: 'Other'
    };
  }

  const { browser, os } = getBrowserAndOS();
  const isSupported = ('serviceWorker' in navigator) && (
    typeof (window as any).BeforeInstallPromptEvent !== 'undefined' || 
    isIOSDevice() || 
    ('standalone' in window.navigator)
  );
  
  const isInstalled = checkIsPWAInstalled();
  const canPromptNatively = deferredPrompt !== null;

  // Read skip state
  const lastSkippedStr = localStorage.getItem('pwa_prompt_last_skipped_at');
  const lastSkippedAt = lastSkippedStr ? parseInt(lastSkippedStr, 10) : null;
  const skipCount = parseInt(localStorage.getItem('pwa_skip_count_v1') || '0', 10);
  const pageViews = parseInt(localStorage.getItem('pwa_prompt_page_view_count') || '0', 10);

  // Check cooldown
  const config = getPWAInstallConfig();
  let isCooldownActive = false;
  let cooldownHoursRemaining = 0;

  const isSessionSkipped = sessionStorage.getItem('pwa_skipped_prompt') === 'true';

  if (lastSkippedAt) {
    const msSinceSkip = Date.now() - lastSkippedAt;
    const hoursSinceSkip = msSinceSkip / (1000 * 60 * 60);
    if (hoursSinceSkip < config.cooldownHours) {
      isCooldownActive = true;
      cooldownHoursRemaining = Math.max(0, config.cooldownHours - hoursSinceSkip);
    }
  }

  // Session skip counts as cooldown too unless disabled by cooldownHours = 0
  if (isSessionSkipped && config.cooldownHours > 0) {
    isCooldownActive = true;
  }

  return {
    isSupported,
    isInstalled,
    canPromptNatively,
    lastSkippedAt,
    skipCount,
    pageViews,
    isCooldownActive,
    cooldownHoursRemaining,
    browserName: browser,
    osName: os
  };
}

/**
 * Resets the suppressed prompt states so that the install prompt can be tested/shown instantly
 */
export function resetPWAInstallPromptState() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('pwa_prompt_last_skipped_at');
  localStorage.removeItem('pwa_prompt_page_view_count');
  localStorage.removeItem('pwa_skip_count_v1');
  sessionStorage.removeItem('pwa_skipped_prompt');
  
  logPWAEvent('state_reset', { message: 'All skip/view/cooldown metrics cleared' });
  notifySubscribers();
}

/**
 * Explicitly clears cached installation flags
 */
export function clearPWAInstallationFlag() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('pwa_installed_v1');
  logPWAEvent('installation_flag_cleared', { message: 'Forced uninstalled simulation' });
  notifySubscribers();
}

/**
 * Force manual trigger of installation state
 */
export function simulatePWAInstalled() {
  if (typeof window === 'undefined') return;
  localStorage.setItem('pwa_installed_v1', 'true');
  logPWAEvent('simulate_pwa_installed', { message: 'Simulated installed flag set to true' });
  notifySubscribers();
}

/**
 * Records that the prompt was skipped, saving the timestamp and resetting the page view counter
 */
export function recordPWAPromptSkipped() {
  if (typeof window === 'undefined') return;
  localStorage.setItem('pwa_prompt_last_skipped_at', Date.now().toString());
  localStorage.setItem('pwa_prompt_page_view_count', '0');
  sessionStorage.setItem('pwa_skipped_prompt', 'true');
  
  const currentSkips = parseInt(localStorage.getItem('pwa_skip_count_v1') || '0', 10);
  localStorage.setItem('pwa_skip_count_v1', (currentSkips + 1).toString());

  logPWAEvent('prompt_skipped', { totalSkips: currentSkips + 1 });
  notifySubscribers();
}

/**
 * Records that a page view / load happened, incrementing the count
 */
export function recordPWAPageView() {
  if (typeof window === 'undefined') return;
  const countStr = localStorage.getItem('pwa_prompt_page_view_count') || '0';
  const count = parseInt(countStr, 10) + 1;
  localStorage.setItem('pwa_prompt_page_view_count', count.toString());
  
  logPWAEvent('page_view_recorded', { viewCount: count });
  notifySubscribers();
}

/**
 * Determines whether the PWA installation prompt should automatically appear based on configured strategy
 */
export function shouldShowInstallPromptAuto(): boolean {
  if (typeof window === 'undefined') return false;

  // If already installed, don't show prompt
  if (checkIsPWAInstalled()) {
    console.log('PWA: shouldShowInstallPromptAuto: already installed');
    return false;
  }

  const config = getPWAInstallConfig();

  // 1. Check if suppressed in active sessionStorage
  const isSessionSkipped = sessionStorage.getItem('pwa_skipped_prompt') === 'true';
  // If session is skipped, but cooldownHours is 0, we allow it for testing!
  if (isSessionSkipped && config.cooldownHours > 0) {
    console.log('PWA: shouldShowInstallPromptAuto: suppressed in session');
    return false;
  }

  // 2. Check Cooldown Hours
  const lastSkippedStr = localStorage.getItem('pwa_prompt_last_skipped_at');
  if (lastSkippedStr) {
    const lastSkipped = parseInt(lastSkippedStr, 10);
    const msSinceSkip = Date.now() - lastSkipped;
    const hoursSinceSkip = msSinceSkip / (1000 * 60 * 60);

    if (hoursSinceSkip < config.cooldownHours) {
      console.log('PWA: shouldShowInstallPromptAuto: in cooldown', hoursSinceSkip, config.cooldownHours);
      return false; // Still in cooldown period
    }
  } else {
    // No previous skip - if showOnFirstLoad is enabled, we can show immediately
    if (config.showOnFirstLoad) {
      console.log('PWA: shouldShowInstallPromptAuto: showOnFirstLoad is true');
      return true;
    }
  }

  // 3. Check Page View Counts
  const countStr = localStorage.getItem('pwa_prompt_page_view_count') || '0';
  const pageViews = parseInt(countStr, 10);
  
  if (pageViews < config.minPageViews) {
    console.log('PWA: shouldShowInstallPromptAuto: not enough page views', pageViews, config.minPageViews);
    return false; // Not enough page views yet
  }

  return true;
}

/**
 * PWA Analytics and Event Logging Engine
 */
export interface PWAAnalyticsLog {
  timestamp: number;
  event: string;
  details?: any;
}

let analyticsLogs: PWAAnalyticsLog[] = [];
try {
  if (typeof window !== 'undefined') {
    const cachedLogs = localStorage.getItem('pwa_analytics_logs_v1');
    if (cachedLogs) {
      analyticsLogs = JSON.parse(cachedLogs);
    }
  }
} catch (e) {
  console.warn('Failed to load PWA analytics logs:', e);
}

export function logPWAEvent(event: string, details?: any) {
  const log: PWAAnalyticsLog = {
    timestamp: Date.now(),
    event,
    details
  };
  analyticsLogs.unshift(log); // Newest log first
  
  if (analyticsLogs.length > 50) {
    analyticsLogs = analyticsLogs.slice(0, 50); // limit memory log size
  }

  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem('pwa_analytics_logs_v1', JSON.stringify(analyticsLogs));
    }
  } catch (e) {
    console.warn('Failed to persist PWA analytics logs:', e);
  }

  console.log(`%c[PWA Install Manager] ${event}`, 'color: #0ea5e9; font-weight: bold;', details || '');
}

export function getPWAAnalyticsLogs(): PWAAnalyticsLog[] {
  return analyticsLogs;
}

export function clearPWAAnalyticsLogs() {
  analyticsLogs = [];
  if (typeof window !== 'undefined') {
    localStorage.removeItem('pwa_analytics_logs_v1');
  }
  logPWAEvent('logs_cleared');
  notifySubscribers();
}
