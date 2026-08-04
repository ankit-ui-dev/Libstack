import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Download, 
  X, 
  Smartphone, 
  Share, 
  PlusSquare, 
  Check, 
  Sparkles, 
  ShieldCheck,
  ChevronRight,
  Settings,
  RefreshCw,
  Info,
  Terminal,
  Trash2,
  AlertTriangle,
  HelpCircle,
  ExternalLink,
  Laptop,
  CheckCircle,
  Eye
} from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { toast } from 'sonner';
import { 
  checkIsPWAInstalled,
  isIOSDevice,
  PWABrandingConfig,
  createSvgIconDataUrl,
  getPWAInstallConfig,
  resetPWAInstallPromptState,
  recordPWAPromptSkipped,
  recordPWAPageView,
  shouldShowInstallPromptAuto,
  getPWAState,
  subscribeToPWA,
  setDeferredPromptEvent,
  getDeferredPromptEvent,
  clearDeferredPromptEvent,
  clearPWAInstallationFlag,
  simulatePWAInstalled,
  getPWAAnalyticsLogs,
  clearPWAAnalyticsLogs,
  logPWAEvent,
  getBrowserAndOS,
  DeviceProfile
} from '../services/pwaService';

interface PWAInstallPromptProps {
  branding: PWABrandingConfig;
  isOpenManual?: boolean;
  onCloseManual?: () => void;
}

export function PWAInstallPrompt({
  branding,
  isOpenManual,
  onCloseManual
}: PWAInstallPromptProps) {
  // Reactive PWA state
  const [pwaState, setPwaState] = useState(getPWAState());
  const [isVisible, setIsVisible] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  
  // Developer/QA state
  const [showDevPanel, setShowDevPanel] = useState(false);
  const [cooldownVal, setCooldownVal] = useState('');
  const [viewsVal, setViewsVal] = useState('');
  const [simulatedEnvironment, setSimulatedEnvironment] = useState<string>('default');
  const [analyticsLogs, setAnalyticsLogs] = useState(getPWAAnalyticsLogs());

  // Subscribe to changes in the PWA Service
  useEffect(() => {
    const unsubscribe = subscribeToPWA(() => {
      setPwaState(getPWAState());
      setAnalyticsLogs(getPWAAnalyticsLogs());
    });

    // Record page view count
    recordPWAPageView();

    // Check actual display-mode on mount
    const checkDisplayMode = () => {
      const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || 
                               (window.navigator as any).standalone === true;
      if (isStandaloneMode && !checkIsPWAInstalled()) {
        localStorage.setItem('pwa_installed_v1', 'true');
        logPWAEvent('standalone_detected_on_mount');
      }
    };
    checkDisplayMode();

    return () => {
      unsubscribe();
    };
  }, []);

  // Listen to browser's installation promotion event
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      console.log('PWA: beforeinstallprompt received');
      setDeferredPromptEvent(e);

      // Check auto trigger rules
      if (shouldShowInstallPromptAuto()) {
        console.log('PWA: shouldShowInstallPromptAuto returned true');
        const timer = setTimeout(() => {
          setIsVisible(true);
          logPWAEvent('prompt_auto_triggered', { reason: 'Meets cooldown and pageview requirements' });
        }, 1500);
        return () => clearTimeout(timer);
      } else {
        console.log('PWA: shouldShowInstallPromptAuto returned false');
      }
    };

    const handleAppInstalled = () => {
      localStorage.setItem('pwa_installed_v1', 'true');
      setIsVisible(false);
      logPWAEvent('app_installed_event_fired');
      toast.success(`${branding.appName} installed successfully!`, {
        description: 'You can now launch the app directly from your home screen or app drawer.',
        icon: <CheckCircle className="w-5 h-5 text-emerald-500" />
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    const handleManualTrigger = () => {
      setIsVisible(true);
      logPWAEvent('prompt_manually_triggered_via_event');
    };
    window.addEventListener('pwa-manual-trigger', handleManualTrigger);

    // Initial triggers for unsupported or alternate prompt mechanisms (e.g. iOS)
    if (isIOSDevice() && !checkIsPWAInstalled() && shouldShowInstallPromptAuto()) {
      const timer = setTimeout(() => {
        setIsVisible(true);
        logPWAEvent('prompt_auto_triggered_ios', { reason: 'iOS device auto detection' });
      }, 2000);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('pwa-manual-trigger', handleManualTrigger);
      };
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('pwa-manual-trigger', handleManualTrigger);
    };
  }, [branding.appName]);

  // Synchronize manual trigger prop
  useEffect(() => {
    if (isOpenManual) {
      setIsVisible(true);
      logPWAEvent('prompt_manually_triggered_via_prop');
    }
  }, [isOpenManual]);

  // Handle local dev settings sync
  useEffect(() => {
    const config = getPWAInstallConfig();
    setCooldownVal(config.cooldownHours.toString());
    setViewsVal(config.minPageViews.toString());
  }, [pwaState.lastSkippedAt]);

  const handleSkip = () => {
    setIsVisible(false);
    recordPWAPromptSkipped();
    toast.info('Installation prompt postponed.', {
      description: pwaState.isCooldownActive 
        ? `We will not prompt you again automatically for a while.` 
        : `You can always install later from the Sidebar menu.`,
      duration: 3500
    });
    if (onCloseManual) onCloseManual();
  };

  const handleInstallClick = async () => {
    logPWAEvent('install_clicked', { nativePromptAvailable: pwaState.canPromptNatively });
    
    // Check if we can trigger native prompt
    const promptEvent = getDeferredPromptEvent();
    if (promptEvent) {
      setIsInstalling(true);
      try {
        promptEvent.prompt();
        const choiceResult = await promptEvent.userChoice;
        logPWAEvent('install_choice_outcome', { outcome: choiceResult.outcome });
        
        if (choiceResult.outcome === 'accepted') {
          localStorage.setItem('pwa_installed_v1', 'true');
          setIsVisible(false);
          clearDeferredPromptEvent();
        } else {
          toast.info('Installation canceled by user.');
        }
      } catch (err) {
        logPWAEvent('install_native_error', { error: String(err) });
        console.error('Failed to trigger PWA install prompt:', err);
      } finally {
        setIsInstalling(false);
      }
    } else {
      // Degrade gracefully: No native event, so show highly specific visual instructions
      setShowManualGuide(true);
      logPWAEvent('manual_guide_displayed', { environment: simulatedEnvironment });
    }
  };

  const handleApplyDevSettings = () => {
    const cooldown = parseFloat(cooldownVal);
    const views = parseInt(viewsVal, 10);

    if (isNaN(cooldown) || isNaN(views)) {
      toast.error('Invalid configuration values.');
      return;
    }

    localStorage.setItem('pwa_config_cooldown_hours', cooldown.toString());
    localStorage.setItem('pwa_config_min_page_views', views.toString());
    logPWAEvent('dev_strategy_updated', { cooldown, minViews: views });
    toast.success('PWA testing strategy updated!');
  };

  const handleResetSuppressedStates = () => {
    resetPWAInstallPromptState();
    toast.success('Skipped state & view counts have been reset!', {
      description: 'The automated installer trigger is now primed.'
    });
  };

  const handleSimulateUninstall = () => {
    clearPWAInstallationFlag();
    toast.success('Simulated uninstall successful!', {
      description: 'App state reverted to "not installed".'
    });
  };

  const handleSimulateInstall = () => {
    simulatePWAInstalled();
    toast.success('Simulated install successful!', {
      description: 'PWA states marked as installed.'
    });
    setIsVisible(false);
    if (onCloseManual) onCloseManual();
  };

  const handleForcePromptOpen = () => {
    setIsVisible(true);
    logPWAEvent('forced_prompt_open_via_debug');
  };

  const handleClearAnalytics = () => {
    clearPWAAnalyticsLogs();
    toast.success('Analytics logs cleared.');
  };

  // Determine current active Profile (actual vs. simulated)
  const activeProfile: DeviceProfile = (() => {
    if (simulatedEnvironment === 'default') {
      const actual = getBrowserAndOS();
      return { ...actual, isStandalone: pwaState.isInstalled };
    }

    // Handle simulations for testing
    switch (simulatedEnvironment) {
      case 'ios_safari':
        return { browser: 'Safari', os: 'iOS', isStandalone: false };
      case 'ios_chrome':
        return { browser: 'Chrome', os: 'iOS', isStandalone: false };
      case 'android_chrome':
        return { browser: 'Chrome', os: 'Android', isStandalone: false };
      case 'android_firefox':
        return { browser: 'Firefox', os: 'Android', isStandalone: false };
      case 'desktop_chrome':
        return { browser: 'Chrome', os: 'Windows', isStandalone: false };
      case 'desktop_safari':
        return { browser: 'Safari', os: 'macOS', isStandalone: false };
      default:
        return { browser: 'Other', os: 'Other', isStandalone: false };
    }
  })();

  const iconUrl = branding.logoUrl || createSvgIconDataUrl(branding.shortName || branding.appName, branding.primaryColor);

  // Skip rendering if already in standalone app mode
  if (pwaState.isInstalled && !isOpenManual && simulatedEnvironment === 'default') {
    return null;
  }

  // Define steps dynamically based on OS and Browser
  const getInstallationSteps = (): { title: string; desc: React.ReactNode; icon: React.ReactNode }[] => {
    const { os, browser } = activeProfile;

    if (os === 'iOS') {
      if (browser === 'Safari') {
        return [
          {
            title: 'Open Share Panel',
            desc: <>Tap the <span className="inline-flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded border border-white/25 text-white"><Share className="w-3.5 h-3.5 text-blue-400" /> Share</span> button at the bottom of Safari.</>,
            icon: <Share className="w-4 h-4 text-blue-400" />
          },
          {
            title: 'Select Add to Home Screen',
            desc: <>Scroll down and tap <span className="inline-flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded border border-white/25 text-white"><PlusSquare className="w-3.5 h-3.5 text-emerald-400" /> Add to Home Screen</span>.</>,
            icon: <PlusSquare className="w-4 h-4 text-emerald-400" />
          },
          {
            title: 'Confirm Installation',
            desc: <>Tap <strong className="text-white">Add</strong> in the top-right corner to place the app shortcut on your screen.</>,
            icon: <Check className="w-4 h-4 text-amber-400" />
          }
        ];
      } else {
        return [
          {
            title: 'Switch to Safari Browser',
            desc: 'iOS strictly restricts installing web apps from third-party browsers. Please open this website inside Safari.',
            icon: <AlertTriangle className="w-4 h-4 text-red-400" />
          },
          {
            title: 'Safari Alternative',
            desc: 'In Safari, tap Share -> Add to Home Screen to complete your installation.',
            icon: <Share className="w-4 h-4 text-blue-400" />
          }
        ];
      }
    }

    if (os === 'Android') {
      if (browser === 'Firefox') {
        return [
          {
            title: 'Open Settings Menu',
            desc: 'Tap the three-dot options icon in the bottom-right corner of Firefox.',
            icon: <Settings className="w-4 h-4 text-blue-400" />
          },
          {
            title: 'Select Install app',
            desc: 'Scroll down and tap Install or Add to Home Screen.',
            icon: <Download className="w-4 h-4 text-emerald-400" />
          },
          {
            title: 'Confirm Shortcut',
            desc: 'Tap Add to confirm placing the application shortcut.',
            icon: <Check className="w-4 h-4 text-amber-400" />
          }
        ];
      } else {
        // Standard Android Chrome/Edge fallbacks
        return [
          {
            title: 'Open Chrome Menu',
            desc: 'Tap the three-dot menu button in the top-right corner of your browser.',
            icon: <Settings className="w-4 h-4 text-blue-400" />
          },
          {
            title: 'Select Install / Add to Screen',
            desc: <>Tap <strong className="text-white">Install app</strong> or <strong className="text-white">Add to Home screen</strong> in the menu options.</>,
            icon: <Download className="w-4 h-4 text-emerald-400" />
          },
          {
            title: 'App Installation completes',
            desc: 'The app is configured in the background. A launch shortcut will be available in your apps list.',
            icon: <Check className="w-4 h-4 text-amber-400" />
          }
        ];
      }
    }

    // Desktop
    if (browser === 'Safari') {
      return [
        {
          title: 'Open Safari File Menu',
          desc: 'Click on File in the top menu bar of your macOS device.',
          icon: <Laptop className="w-4 h-4 text-blue-400" />
        },
        {
          title: 'Add to Dock',
          desc: <>Select <strong className="text-white">Add to Dock...</strong> from the file list.</>,
          icon: <PlusSquare className="w-4 h-4 text-emerald-400" />
        },
        {
          title: 'Launch application',
          desc: 'Enjoy a standalone application sandbox window loaded directly from your Dock.',
          icon: <Check className="w-4 h-4 text-amber-400" />
        }
      ];
    }

    // Desktop Chrome / Edge
    return [
      {
        title: 'Locate Install Button',
        desc: 'Look at the browser address bar (URL field). Click on the installation shortcut button (usually a small monitor with a plus or an arrow).',
        icon: <Laptop className="w-4 h-4 text-blue-400" />
      },
      {
        title: 'Alternative Menu Install',
        desc: 'Or, tap the browser menu (top-right three dots) and click "Save and share" -> "Install page..." or "Install app".',
        icon: <Download className="w-4 h-4 text-emerald-400" />
      },
      {
        title: 'Enjoy Native Sandbox',
        desc: 'The platform launches in a clean standalone workspace container with hardware acceleration and dedicated offline performance.',
        icon: <Check className="w-4 h-4 text-amber-400" />
      }
    ];
  };

  return (
    <>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:max-w-md w-auto md:w-[420px] z-[110]"
          >
            {/* Main Installer card */}
            <div className="relative bg-[#0b0f19] text-white p-6 rounded-3xl shadow-[0_24px_60px_rgba(0,0,0,0.9)] border border-slate-800/80 backdrop-blur-xl overflow-hidden">
              
              {/* Premium Glow Aura */}
              <div 
                className="absolute -top-24 -right-24 w-48 h-48 rounded-full blur-3xl opacity-20 pointer-events-none"
                style={{ backgroundColor: branding.primaryColor || '#2563eb' }}
              />

              <div className="relative z-10 flex flex-col">
                {/* Header Badge & Action panel */}
                <div className="flex items-center justify-between gap-2 mb-4">
                  <Badge 
                    onClick={() => setShowDevPanel(!showDevPanel)}
                    className="bg-slate-900/90 text-white border border-slate-800 text-[10px] font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5 tracking-wider uppercase cursor-pointer select-none hover:bg-slate-800/80 transition-all"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span>
                      {simulatedEnvironment !== 'default' 
                        ? `Simulating ${activeProfile.os}/${activeProfile.browser}` 
                        : pwaState.isInstalled ? 'App Installed' : 'Ready to Install'}
                    </span>
                  </Badge>
                  
                  <div className="flex items-center gap-1.5">
                    {/* Always visible gear icon in development builds */}
                    {(process.env.NODE_ENV !== 'production' || window.location.search.includes('pwa_debug=true')) && (
                      <button
                        onClick={() => setShowDevPanel(!showDevPanel)}
                        className={`p-1.5 rounded-full transition-all ${showDevPanel ? 'bg-primary text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                        title="PWA Install Manager Debug Console"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={handleSkip}
                      className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                      aria-label="Postpone Installation"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Developer Configuration Overlay Panel */}
                <AnimatePresence>
                  {showDevPanel && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mb-5 bg-[#131926] border border-slate-800/80 rounded-2xl p-4 overflow-hidden text-xs max-h-[350px] overflow-y-auto"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                        <h4 className="text-[11px] font-black text-slate-300 uppercase tracking-widest flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5 text-blue-400" />
                          <span>QA Debug Manager</span>
                        </h4>
                        <Badge className="bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/20 border-none font-bold text-[9px] py-0.5 px-2">
                          Active State
                        </Badge>
                      </div>
                      
                      {/* Live State Inspector */}
                      <div className="grid grid-cols-2 gap-2 bg-[#0b0f19] p-2.5 rounded-xl border border-slate-800 mb-3 text-[10px] font-mono text-slate-400">
                        <div>Supported: <span className={pwaState.isSupported ? 'text-green-400' : 'text-red-400'}>{pwaState.isSupported ? 'true' : 'false'}</span></div>
                        <div>Installed: <span className={pwaState.isInstalled ? 'text-green-400' : 'text-slate-500'}>{pwaState.isInstalled ? 'true' : 'false'}</span></div>
                        <div>Native Prompt: <span className={pwaState.canPromptNatively ? 'text-green-400' : 'text-amber-500'}>{pwaState.canPromptNatively ? 'true' : 'false'}</span></div>
                        <div>Skips Count: <span className="text-white">{pwaState.skipCount}</span></div>
                        <div>Page Views: <span className="text-white">{pwaState.pageViews}</span></div>
                        <div>Cooldown: <span className={pwaState.isCooldownActive ? 'text-amber-400' : 'text-slate-500'}>{pwaState.isCooldownActive ? `Active (${pwaState.cooldownHoursRemaining.toFixed(1)}h)` : 'No'}</span></div>
                      </div>

                      {/* Simulation Environment Control */}
                      <div className="mb-3">
                        <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                          Simulate Browser / OS Profile
                        </label>
                        <select
                          value={simulatedEnvironment}
                          onChange={(e) => {
                            setSimulatedEnvironment(e.target.value);
                            logPWAEvent('debug_simulation_changed', { environment: e.target.value });
                          }}
                          className="w-full bg-[#0b0f19] border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-semibold"
                        >
                          <option value="default">Default (Detect Actual Environment)</option>
                          <option value="ios_safari">iPhone / iPad (Safari)</option>
                          <option value="ios_chrome">iPhone / iPad (Google Chrome)</option>
                          <option value="android_chrome">Android (Google Chrome)</option>
                          <option value="android_firefox">Android (Firefox Mobile)</option>
                          <option value="desktop_chrome">Desktop (Windows/Mac Chrome)</option>
                          <option value="desktop_safari">Desktop macOS (Safari Sonoma+)</option>
                        </select>
                      </div>

                      <div className="space-y-3 pt-1 border-t border-slate-800/60 mt-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Cooldown hrs</label>
                            <input 
                              type="number"
                              value={cooldownVal}
                              onChange={(e) => setCooldownVal(e.target.value)}
                              className="w-full bg-[#0b0f19] border border-slate-800 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Min views</label>
                            <input 
                              type="number"
                              value={viewsVal}
                              onChange={(e) => setViewsVal(e.target.value)}
                              className="w-full bg-[#0b0f19] border border-slate-800 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500 font-semibold"
                            />
                          </div>
                        </div>

                        <div className="flex gap-1.5 flex-wrap">
                          <Button onClick={handleApplyDevSettings} size="sm" className="text-[10px] h-7 px-2 rounded-lg font-bold bg-blue-600 hover:bg-blue-500 flex-1">
                            Save Rules
                          </Button>
                          <Button onClick={handleResetSuppressedStates} variant="outline" size="sm" className="text-[10px] h-7 px-2 rounded-lg font-bold border-slate-800 hover:bg-slate-800 text-amber-500 flex-1">
                            Reset State
                          </Button>
                        </div>

                        <div className="flex gap-1.5 flex-wrap">
                          <Button onClick={handleSimulateUninstall} variant="outline" size="sm" className="text-[10px] h-7 px-2 rounded-lg font-bold border-slate-800 hover:bg-slate-800 text-red-400 flex-1">
                            Simulate Uninstall
                          </Button>
                          <Button onClick={handleSimulateInstall} variant="outline" size="sm" className="text-[10px] h-7 px-2 rounded-lg font-bold border-slate-800 hover:bg-slate-800 text-emerald-400 flex-1">
                            Simulate Install
                          </Button>
                        </div>

                        <Button onClick={handleForcePromptOpen} variant="outline" size="sm" className="w-full text-[10px] h-7 rounded-lg font-semibold border-slate-800 hover:bg-slate-800 text-slate-300">
                          Force Dialog Pop
                        </Button>
                      </div>

                      {/* Live logs list */}
                      <div className="mt-4 pt-3 border-t border-slate-800">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Analytics Events Logger</span>
                          <button onClick={handleClearAnalytics} className="text-red-400 hover:text-red-300 text-[9px] font-bold flex items-center gap-1">
                            <Trash2 className="w-2.5 h-2.5" /> Clear
                          </button>
                        </div>
                        <div className="bg-[#0b0f19] rounded-xl p-2 max-h-[100px] overflow-y-auto border border-slate-800 text-[9px] font-mono space-y-1">
                          {analyticsLogs.length === 0 ? (
                            <div className="text-slate-600 text-center py-2">No event logs recorded yet.</div>
                          ) : (
                            analyticsLogs.map((log, idx) => (
                              <div key={idx} className="border-b border-slate-900/60 pb-1 flex justify-between gap-1">
                                <span className="text-sky-400 shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                                <span className="text-slate-300 truncate flex-1 text-left">{log.event}</span>
                                {log.details && (
                                  <span className="text-slate-500 shrink-0 truncate max-w-[80px]">
                                    {JSON.stringify(log.details)}
                                  </span>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Application Information Header */}
                <div className="flex items-start gap-4 mb-5">
                  <div className="relative shrink-0">
                    <div 
                      className="w-14 h-14 rounded-2xl p-0.5 shadow-lg flex items-center justify-center overflow-hidden bg-white/10 border border-white/20"
                      style={{ backgroundColor: branding.primaryColor || '#2563eb' }}
                    >
                      <img 
                        src={iconUrl} 
                        alt={branding.appName} 
                        className="w-full h-full object-cover rounded-xl"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-white p-1 rounded-full border-2 border-[#0b0f19]">
                      <ShieldCheck className="w-3.5 h-3.5 fill-emerald-500 text-white" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl font-black tracking-tight text-white line-clamp-1">
                      {branding.appName}
                    </h3>
                    <p className="text-xs font-semibold text-slate-400 leading-relaxed mt-1">
                      {pwaState.isInstalled 
                        ? `Enjoy your dedicated workspace, loaded with real-time sync and high availability.`
                        : `Install ${branding.appName} for instant, offline-ready 1-tap workspace access on your device.`}
                    </p>
                  </div>
                </div>

                {/* Expandable Manual Instructions Panel */}
                <AnimatePresence>
                  {showManualGuide && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mb-5 bg-[#131926] border border-slate-800/60 rounded-2xl p-4 overflow-hidden text-xs"
                    >
                      <div className="flex items-center gap-1.5 text-blue-400 font-bold uppercase tracking-wider text-[10px] mb-3">
                        <HelpCircle className="w-4 h-4" />
                        <span>How to Install Natively (No Prompt Triggered)</span>
                      </div>
                      
                      <div className="space-y-3">
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          Your browser is currently not issuing automatic installation prompts. Follow these simple steps instead:
                        </p>
                        
                        {getInstallationSteps().map((step, idx) => (
                          <div key={idx} className="flex items-start gap-3 bg-[#0b0f19] p-3 rounded-xl border border-slate-800/80">
                            <div className="w-6 h-6 rounded-lg bg-blue-500/10 text-blue-400 font-extrabold text-[11px] flex items-center justify-center shrink-0 border border-blue-500/15">
                              {idx + 1}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h5 className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
                                {step.icon}
                                <span>{step.title}</span>
                              </h5>
                              <p className="text-slate-400 text-[10px] leading-relaxed mt-0.5">{step.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>

                      <Button 
                        onClick={() => setShowManualGuide(false)} 
                        variant="ghost" 
                        size="sm" 
                        className="w-full text-[10px] text-slate-400 hover:text-white hover:bg-white/5 h-8 mt-3 font-semibold rounded-lg border border-slate-800"
                      >
                        Collapse Instructions
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Features highlights badge panel */}
                {!showManualGuide && (
                  <div className="bg-[#131926] border border-slate-800/60 rounded-2xl p-4 mb-5">
                    <div className="grid grid-cols-2 gap-y-3 gap-x-3 text-[11px] font-bold text-slate-300">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0 shadow-[0_0_8px_rgba(96,165,250,0.5)]" />
                        <span>Fast 1-Tap Access</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
                        <span>No URL address bar</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
                        <span>Standalone window</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-fuchsia-400 shrink-0 shadow-[0_0_8px_rgba(232,121,249,0.5)]" />
                        <span>Cache performance</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleSkip}
                    variant="ghost"
                    className="flex-1 text-slate-300 hover:text-white hover:bg-white/10 text-xs font-extrabold h-11 rounded-2xl border border-slate-800 bg-transparent transition-all"
                  >
                    Postpone
                  </Button>
                  
                  {pwaState.isInstalled ? (
                    <Button
                      onClick={() => {
                        window.location.href = '/';
                        setIsVisible(false);
                        if (onCloseManual) onCloseManual();
                        toast.success(`Launching standalone app interface!`);
                      }}
                      className="flex-1 text-white font-extrabold text-xs h-11 rounded-2xl shadow-xl gap-2 transition-all hover:scale-[1.01] active:scale-[0.99]"
                      style={{ backgroundColor: branding.primaryColor || '#2563eb' }}
                    >
                      <Smartphone className="w-4 h-4 animate-pulse" />
                      <span>Launch App</span>
                    </Button>
                  ) : (
                    <Button
                      onClick={handleInstallClick}
                      disabled={isInstalling}
                      className="flex-1 text-white font-extrabold text-xs h-11 rounded-2xl shadow-xl gap-2 transition-all hover:scale-[1.01] active:scale-[0.99]"
                      style={{ backgroundColor: branding.primaryColor || '#2563eb' }}
                    >
                      {isInstalling ? (
                        <span>Installing...</span>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          <span>{showManualGuide ? 'See Steps Above' : 'Install App'}</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
