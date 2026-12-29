import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { KaabaComponent } from './kaaba.component';
import { SalahAppService } from '../../../service/salah-app.service';

interface MockOrientationEventInit extends EventInit {
  alpha?: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number;
}

function dispatchOrientation(type: string, init: MockOrientationEventInit): void {
  const event = new Event(type) as Event & MockOrientationEventInit;
  Object.defineProperty(event, 'alpha', { value: init.alpha ?? null });
  Object.defineProperty(event, 'absolute', { value: init.absolute ?? false });
  if ('webkitCompassHeading' in init) {
    Object.defineProperty(event, 'webkitCompassHeading', { value: init.webkitCompassHeading });
  }
  window.dispatchEvent(event);
}

describe('KaabaComponent', () => {
  let component: KaabaComponent;
  let fixture: ComponentFixture<KaabaComponent>;
  let location$: BehaviorSubject<{ latitude: number; longitude: number } | null>;
  let error$: BehaviorSubject<string | null>;

  beforeEach(async () => {
    location$ = new BehaviorSubject<{ latitude: number; longitude: number } | null>({
      latitude: 21.422487,
      longitude: 38.826206
    });
    error$ = new BehaviorSubject<string | null>(null);

    const salahServiceMock = {
      location$: location$.asObservable(),
      error$: error$.asObservable(),
      getKaabaDirection: () => of(90),
      getAddress: () => of({ display_name: 'Test Location' }),
      getLocation: jasmine.createSpy('getLocation')
    };

    await TestBed.configureTestingModule({
      imports: [KaabaComponent],
      providers: [
        provideRouter([]),
        { provide: SalahAppService, useValue: salahServiceMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(KaabaComponent);
    component = fixture.componentInstance;
    component.isIOS.set(false);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('starts in static North-up mode without is-live class', () => {
    const rose = fixture.nativeElement.querySelector('.compass-rose-layer') as HTMLElement;
    expect(component.hasLiveSensor()).toBeFalse();
    expect(component.dialRotation()).toBe(0);
    expect(rose.classList.contains('is-live')).toBeFalse();
  });

  it('updates dialRotation and DOM transform synchronously with heading updates', () => {
    dispatchOrientation('deviceorientationabsolute', { alpha: 270, absolute: true }); // heading = 90°
    fixture.detectChanges();

    const rose = fixture.nativeElement.querySelector('.compass-rose-layer') as HTMLElement;
    expect(component.hasLiveSensor()).toBeTrue();
    expect(component.deviceHeading()).toBe(90);
    expect(component.dialRotation()).toBe(-90);
    expect(component.isAligned()).toBeTrue();
    expect(rose.classList.contains('is-live')).toBeTrue();
    expect(rose.style.transform).toBe('rotate(-90deg)');
  });

  it('rotates smoothly along the shortest path past multiple counter-clockwise turns (>540°)', () => {
    // Rotate counter-clockwise in 90° steps for 2.5 full turns (heading: 0 -> 270 -> 180 -> 90 -> 0 ...)
    const headings = [0, 270, 180, 90, 0, 270, 180, 90, 0, 270, 180];
    let prevDial = 0;

    for (let i = 0; i < headings.length; i++) {
      const target = headings[i];
      // Send enough repeated samples for smoothing filter to converge close to target
      for (let s = 0; s < 30; s++) {
        dispatchOrientation('deviceorientationabsolute', {
          alpha: (360 - target) % 360,
          absolute: true
        });
        const currentDial = component.dialRotation();
        if (i > 0) {
          expect(Math.abs(currentDial - prevDial)).toBeLessThan(95);
        }
        prevDial = currentDial;
      }
    }

    // Dial should have accumulated continuously in the positive direction (~+900°), never jumping back
    expect(component.dialRotation()).toBeGreaterThan(880);
    expect(component.dialRotation()).toBeLessThan(920);
  });

  it('ignores non-finite and negative compass readings without sticking the dial', () => {
    dispatchOrientation('deviceorientationabsolute', { alpha: 270, absolute: true }); // heading = 90°
    expect(component.deviceHeading()).toBe(90);
    expect(component.dialRotation()).toBe(-90);

    dispatchOrientation('deviceorientationabsolute', { alpha: Number.NaN, absolute: true });
    dispatchOrientation('deviceorientationabsolute', { alpha: Number.POSITIVE_INFINITY, absolute: true });
    dispatchOrientation('deviceorientation', { webkitCompassHeading: -1, alpha: null });
    dispatchOrientation('deviceorientation', { webkitCompassHeading: Number.NEGATIVE_INFINITY, alpha: null });

    expect(component.deviceHeading()).toBe(90);
    expect(component.dialRotation()).toBe(-90);

    // Subsequent valid reading must still update dial
    dispatchOrientation('deviceorientationabsolute', { alpha: 180, absolute: true }); // heading = 180°
    expect(component.deviceHeading()).toBeCloseTo(118.8, 1);
    expect(component.dialRotation()).toBeCloseTo(-118.8, 1);
  });

  it('resets dial rotation and recovers cleanly on recheckSensors()', () => {
    dispatchOrientation('deviceorientationabsolute', { alpha: 270, absolute: true }); // heading = 90°
    expect(component.dialRotation()).toBe(-90);

    component.recheckSensors();
    fixture.detectChanges();

    const rose = fixture.nativeElement.querySelector('.compass-rose-layer') as HTMLElement;
    expect(component.hasLiveSensor()).toBeFalse();
    expect(component.deviceHeading()).toBeNull();
    expect(component.dialRotation()).toBe(0);
    expect(rose.classList.contains('is-live')).toBeFalse();

    dispatchOrientation('deviceorientationabsolute', { alpha: 180, absolute: true }); // heading = 180°
    fixture.detectChanges();

    expect(component.deviceHeading()).toBe(180);
    expect(component.dialRotation()).toBe(-180);
    expect(rose.style.transform).toBe('rotate(-180deg)');
  });

  it('falls back to absolute deviceorientation until deviceorientationabsolute emits', () => {
    component.recheckSensors();

    // Non-absolute event should be ignored when ondeviceorientationabsolute exists
    if ('ondeviceorientationabsolute' in window) {
      dispatchOrientation('deviceorientation', { alpha: 100, absolute: false });
      expect(component.hasLiveSensor()).toBeFalse();
    }

    // Absolute event on deviceorientation works before deviceorientationabsolute emits
    dispatchOrientation('deviceorientation', { alpha: 300, absolute: true }); // heading = 60°
    expect(component.hasLiveSensor()).toBeTrue();
    expect(component.deviceHeading()).toBe(60);

    // Once deviceorientationabsolute emits, stale deviceorientation events are ignored
    dispatchOrientation('deviceorientationabsolute', { alpha: 270, absolute: true }); // heading = 90°
    const afterAbsolute = component.deviceHeading();
    dispatchOrientation('deviceorientation', { alpha: 0, absolute: true });
    expect(component.deviceHeading()).toBe(afterAbsolute);
  });
});
