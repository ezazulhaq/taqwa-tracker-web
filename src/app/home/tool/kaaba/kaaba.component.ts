import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { SalahAppService } from '../../../service/salah-app.service';

interface ExtendedDeviceOrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

interface DeviceOrientationConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

interface CompassTick {
  readonly deg: number;
  readonly isCardinal: boolean;
  readonly isMajor: boolean;
  readonly isMedium: boolean;
  readonly label: string | null;
}

interface CompassSector {
  readonly label: string;
  readonly deg: number;
  readonly isPrimary: boolean;
}

const KAABA_LATITUDE = 21.422487;
const KAABA_LONGITUDE = 39.826206;
const EARTH_RADIUS_KM = 6371;
const ALIGNMENT_TOLERANCE_DEG = 5;

const CARDINAL_ANGLES: Record<number, string> = {
  0: 'N',
  90: 'E',
  180: 'S',
  270: 'W'
};

const COMPASS_TICKS: readonly CompassTick[] = Array.from({ length: 72 }, (_, idx) => {
  const deg = idx * 5;
  const isCardinal = deg % 90 === 0;
  const isMajor = deg % 30 === 0;
  const isMedium = deg % 15 === 0;
  return {
    deg,
    isCardinal,
    isMajor,
    isMedium,
    label: isMajor && !isCardinal ? String(deg) : null
  };
});

const COMPASS_SECTORS: readonly CompassSector[] = [
  { label: 'N', deg: 0, isPrimary: true },
  { label: 'NE', deg: 45, isPrimary: false },
  { label: 'E', deg: 90, isPrimary: true },
  { label: 'SE', deg: 135, isPrimary: false },
  { label: 'S', deg: 180, isPrimary: true },
  { label: 'SW', deg: 225, isPrimary: false },
  { label: 'W', deg: 270, isPrimary: true },
  { label: 'NW', deg: 315, isPrimary: false }
];

@Component({
  selector: 'app-kaaba',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './kaaba.component.html',
  styleUrl: './kaaba.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg !max-w-5xl text-left relative'
  }
})
export class KaabaComponent implements OnInit {
  private readonly salahService = inject(SalahAppService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private orientationListener?: (event: ExtendedDeviceOrientationEvent) => void;
  private orientationEventType?: string;
  private lastDialAngle: number | null = null;
  private wasAligned = false;

  readonly ticks = COMPASS_TICKS;
  readonly sectors = COMPASS_SECTORS;

  readonly location = toSignal(this.salahService.location$, { initialValue: null });
  readonly locationError = toSignal(this.salahService.error$, { initialValue: null });
  readonly qiblaBearing = toSignal(this.salahService.getKaabaDirection(), { initialValue: null });

  readonly address = signal<string>('');
  readonly isLoadingAddress = signal<boolean>(true);
  readonly isIOS = signal<boolean>(false);
  readonly isPermissionRequired = signal<boolean>(false);
  readonly isPermissionGranted = signal<boolean>(false);
  readonly permissionDenied = signal<boolean>(false);

  readonly deviceHeading = signal<number | null>(null);
  readonly hasLiveSensor = signal<boolean>(false);
  readonly dialRotation = signal<number>(0);
  readonly showCalibrationTip = signal<boolean>(false);

  readonly formattedQiblaBearing = computed(() => {
    const bearing = this.qiblaBearing();
    return bearing === null ? null : Math.round((bearing % 360 + 360) % 360);
  });

  readonly qiblaSector = computed(() => {
    const bearing = this.qiblaBearing();
    if (bearing === null) return '';
    const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const idx = Math.round(((bearing % 360 + 360) % 360) / 22.5) % 16;
    return dirs[idx];
  });

  readonly formattedHeading = computed(() => {
    const heading = this.deviceHeading();
    return heading === null ? null : Math.round((heading % 360 + 360) % 360);
  });

  readonly distanceToKaabaKm = computed(() => {
    const loc = this.location();
    if (!loc) return null;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(KAABA_LATITUDE - loc.latitude);
    const dLon = toRad(KAABA_LONGITUDE - loc.longitude);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(loc.latitude)) *
      Math.cos(toRad(KAABA_LATITUDE)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(EARTH_RADIUS_KM * c);
  });

  readonly formattedCoordinates = computed(() => {
    const loc = this.location();
    if (!loc) return '';
    const latDir = loc.latitude >= 0 ? 'N' : 'S';
    const lonDir = loc.longitude >= 0 ? 'E' : 'W';
    return `${Math.abs(loc.latitude).toFixed(2)}° ${latDir} · ${Math.abs(loc.longitude).toFixed(2)}° ${lonDir}`;
  });

  readonly signedTurnDelta = computed<number | null>(() => {
    const bearing = this.qiblaBearing();
    const heading = this.deviceHeading();
    if (!this.hasLiveSensor() || bearing === null || heading === null) {
      return null;
    }
    return ((bearing - heading + 540) % 360) - 180;
  });

  readonly isAligned = computed(() => {
    const delta = this.signedTurnDelta();
    return delta !== null && Math.abs(delta) <= ALIGNMENT_TOLERANCE_DEG;
  });

  readonly turnDirection = computed<'aligned' | 'left' | 'right' | 'static'>(() => {
    const delta = this.signedTurnDelta();
    if (delta === null) return 'static';
    if (Math.abs(delta) <= ALIGNMENT_TOLERANCE_DEG) return 'aligned';
    return delta > 0 ? 'right' : 'left';
  });

  readonly turnDegreesAbs = computed(() => {
    const delta = this.signedTurnDelta();
    return delta === null ? 0 : Math.round(Math.abs(delta));
  });

  readonly guidanceHeadline = computed(() => {
    if (this.locationError()) return 'Location Access Needed';
    if (this.qiblaBearing() === null) return 'Finding Qibla Bearing…';
    if (this.isPermissionRequired() && !this.isPermissionGranted()) return 'Enable Compass Sensor';

    switch (this.turnDirection()) {
      case 'aligned':
        return 'Aligned · Facing Qibla';
      case 'right':
        return `Turn right · ${this.turnDegreesAbs()}°`;
      case 'left':
        return `Turn left · ${this.turnDegreesAbs()}°`;
      case 'static':
        return `Qibla at ${this.formattedQiblaBearing()}° ${this.qiblaSector()}`;
    }
  });

  readonly guidanceSubtitle = computed(() => {
    if (this.locationError()) {
      return this.locationError() as string;
    }
    if (this.qiblaBearing() === null) {
      return 'Waiting for GPS coordinates to compute direction toward Makkah.';
    }
    if (this.isPermissionRequired() && !this.isPermissionGranted()) {
      return 'Tap Enable Compass below so your device orientation updates the live dial.';
    }
    if (this.hasLiveSensor()) {
      return this.isAligned()
        ? 'You are facing the direction of the Kaaba within ±5°.'
        : 'Hold your device flat and rotate until the gold Kaaba marker meets the top index.';
    }
    return 'Static North-up view active. Align N toward geographic North to face the Kaaba marker.';
  });

  readonly kaabaMarkerRotation = computed(() => {
    const bearing = this.qiblaBearing();
    return bearing ?? 0;
  });

  readonly sensorStatusLabel = computed(() => {
    if (this.isPermissionRequired() && !this.isPermissionGranted()) {
      return 'Permission needed';
    }
    if (this.hasLiveSensor()) {
      return 'Live compass sensor';
    }
    return 'Static North-up reference';
  });

  constructor() {
    if (this.isBrowser) {
      this.isIOS.set(/iPad|iPhone|iPod/.test(navigator.userAgent));
    }

    // Smooth shortest-path rotation for the compass rose
    effect(() => {
      const target = this.hasLiveSensor() && this.deviceHeading() !== null
        ? -(this.deviceHeading() as number)
        : 0;

      if (this.lastDialAngle === null) {
        this.lastDialAngle = target;
        this.dialRotation.set(target);
        return;
      }

      const delta = ((target - this.lastDialAngle + 540) % 360) - 180;
      const nextAngle = this.lastDialAngle + delta;
      this.lastDialAngle = nextAngle;
      this.dialRotation.set(nextAngle);
    });

    // Gentle haptic cue when entering alignment zone
    effect(() => {
      const aligned = this.isAligned();
      if (aligned && !this.wasAligned && this.isBrowser && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(35);
        } catch {
          // Ignore browsers blocking vibrate without recent gesture
        }
      }
      this.wasAligned = aligned;
    });

    // Clear loading state if location fails
    effect(() => {
      if (this.locationError()) {
        this.isLoadingAddress.set(false);
      }
    });

    // Fetch reverse-geocoded location name reactively when location updates
    effect((onCleanup) => {
      const loc = this.location();
      if (!loc) {
        this.address.set('');
        this.isLoadingAddress.set(!this.locationError());
        return;
      }

      this.isLoadingAddress.set(true);
      const sub = this.salahService.getAddress().subscribe({
        next: (response) => {
          this.address.set(response?.display_name ?? '');
          this.isLoadingAddress.set(false);
        },
        error: () => {
          this.address.set('');
          this.isLoadingAddress.set(false);
        }
      });

      onCleanup(() => sub.unsubscribe());
    });

    this.destroyRef.onDestroy(() => this.detachOrientationListener());
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      this.checkOrientationPermission();
    }
  }

  refreshLocation(): void {
    this.isLoadingAddress.set(true);
    this.salahService.getLocation();
  }

  recheckSensors(): void {
    if (!this.isBrowser) return;
    this.detachOrientationListener();
    this.hasLiveSensor.set(false);
    this.deviceHeading.set(null);
    this.checkOrientationPermission();
  }

  toggleCalibrationTip(): void {
    this.showCalibrationTip.update(v => !v);
  }

  checkOrientationPermission(): void {
    if (!this.isBrowser) return;

    const orientationCtor = (window as unknown as { DeviceOrientationEvent?: DeviceOrientationConstructorWithPermission }).DeviceOrientationEvent;

    if (this.isIOS() && orientationCtor && typeof orientationCtor.requestPermission === 'function') {
      this.isPermissionRequired.set(true);
      this.isPermissionGranted.set(false);
      return;
    }

    this.isPermissionRequired.set(false);
    this.isPermissionGranted.set(true);
    this.setupDeviceOrientation();
  }

  onEnableCompass(): void {
    if (!this.isBrowser) return;

    const orientationCtor = (window as unknown as { DeviceOrientationEvent?: DeviceOrientationConstructorWithPermission }).DeviceOrientationEvent;
    if (orientationCtor && typeof orientationCtor.requestPermission === 'function') {
      orientationCtor.requestPermission()
        .then((permissionState) => {
          if (permissionState === 'granted') {
            this.permissionDenied.set(false);
            this.isPermissionGranted.set(true);
            this.isPermissionRequired.set(false);
            this.setupDeviceOrientation();
          } else {
            this.permissionDenied.set(true);
          }
        })
        .catch(() => {
          this.permissionDenied.set(true);
        });
    } else {
      this.recheckSensors();
    }
  }

  private setupDeviceOrientation(): void {
    if (!this.isBrowser) return;

    const win = window as unknown as Record<string, unknown>;
    if ('DeviceOrientationEvent' in win || 'ondeviceorientationabsolute' in win) {
      this.detachOrientationListener();

      this.orientationListener = (event: ExtendedDeviceOrientationEvent) => {
        let rawHeading: number | null = null;
        if (this.isIOS()) {
          rawHeading = typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading)
            ? event.webkitCompassHeading
            : null;
        } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
          rawHeading = (360 - event.alpha) % 360;
        }

        if (rawHeading !== null) {
          this.hasLiveSensor.set(true);
          const normalized = (rawHeading + 360) % 360;
          const prev = this.deviceHeading();
          if (prev === null) {
            this.deviceHeading.set(normalized);
          } else {
            const diff = ((normalized - prev + 540) % 360) - 180;
            this.deviceHeading.set((prev + diff * 0.32 + 360) % 360);
          }
        }
      };

      if (this.isIOS()) {
        this.orientationEventType = 'deviceorientation';
      } else if ('ondeviceorientationabsolute' in win) {
        this.orientationEventType = 'deviceorientationabsolute';
      } else {
        this.orientationEventType = 'deviceorientation';
      }

      window.addEventListener(this.orientationEventType, this.orientationListener as EventListener, true);
    }
  }

  private detachOrientationListener(): void {
    if (this.isBrowser && this.orientationListener && this.orientationEventType) {
      window.removeEventListener(this.orientationEventType, this.orientationListener as EventListener, true);
      this.orientationListener = undefined;
      this.orientationEventType = undefined;
    }
  }

  getCardinalLabel(deg: number): string {
    return CARDINAL_ANGLES[deg] ?? '';
  }
}