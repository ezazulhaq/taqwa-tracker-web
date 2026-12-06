import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TasbihComponent } from './tasbih.component';
import { TasbihService } from '../../../service/tasbih.service';

describe('TasbihComponent', () => {
  let component: TasbihComponent;
  let fixture: ComponentFixture<TasbihComponent>;
  let service: TasbihService;

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [TasbihComponent],
      providers: [provideRouter([])]
    }).compileComponents();

    service = TestBed.inject(TasbihService);
    fixture = TestBed.createComponent(TasbihComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create and select default Subhan Allah dhikr', () => {
    expect(component).toBeTruthy();
    expect(component.tasbihs().length).toBe(3);
    expect(component.selectedTasbih()?.name).toBe('Subhan Allah');
    expect(component.selectedTasbih()?.count).toBe(0);
    expect(component.selectedTasbih()?.targetCount).toBe(33);
    expect(component.roundsCompleted()).toBe(0);
  });

  it('should increment count, update completion percentage, and persist to localStorage', () => {
    component.increment();
    fixture.detectChanges();

    expect(component.selectedTasbih()?.count).toBe(1);
    expect(component.lifetimeCount()).toBe(1);
    expect(component.completionPercentage()).toBeCloseTo((1 / 33) * 100, 2);

    const saved = JSON.parse(localStorage.getItem('tasbih_counters') || '[]');
    expect(saved[0].count).toBe(1);
    expect(saved[0].totalCount).toBe(1);
  });

  it('should mark complete at targetCount, track rounds, trigger completion vibration, and support next round', () => {
    const vibrateSpy = jasmine.createSpy('vibrate').and.returnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrateSpy,
      configurable: true
    });

    for (let i = 0; i < 32; i++) {
      component.increment();
    }
    expect(component.isCountingComplete()).toBeFalse();
    expect(component.roundsCompleted()).toBe(0);

    vibrateSpy.calls.reset();
    component.increment();
    fixture.detectChanges();

    expect(component.selectedTasbih()?.count).toBe(33);
    expect(component.isCountingComplete()).toBeTrue();
    expect(component.roundsCompleted()).toBe(1);
    expect(component.lifetimeCount()).toBe(33);
    expect(component.completionPercentage()).toBe(100);
    expect(vibrateSpy).toHaveBeenCalledWith([100, 50, 100]);

    component.increment();
    expect(component.selectedTasbih()?.count).toBe(33);
    expect(component.roundsCompleted()).toBe(1);

    component.startNextRound();
    fixture.detectChanges();
    expect(component.selectedTasbih()?.count).toBe(0);
    expect(component.isCountingComplete()).toBeFalse();
    expect(component.roundsCompleted()).toBe(1);
    expect(component.lifetimeCount()).toBe(33);
  });

  it('should switch dhikr and remember active selection', () => {
    component.onTasbihSelect('2');
    fixture.detectChanges();

    expect(component.selectedTasbih()?.name).toBe('Alhamdulillah');
    expect(localStorage.getItem('tasbih_selected_id')).toBe('2');

    component.increment();
    expect(service.getTasbihById('2')?.count).toBe(1);
    expect(service.getTasbihById('1')?.count).toBe(0);
  });

  it('should support target presets including unlimited mode', () => {
    component.setTargetPreset(0);
    fixture.detectChanges();

    expect(component.isUnlimitedMode()).toBeTrue();
    expect(component.selectedTasbih()?.targetCount).toBe(0);

    for (let i = 0; i < 40; i++) {
      component.increment();
    }
    fixture.detectChanges();

    expect(component.selectedTasbih()?.count).toBe(40);
    expect(component.isCountingComplete()).toBeFalse();

    component.setTargetPreset(99);
    fixture.detectChanges();
    expect(component.isUnlimitedMode()).toBeFalse();
    expect(component.selectedTasbih()?.targetCount).toBe(99);
    expect(component.selectedTasbih()?.count).toBe(40);
  });

  it('should create, edit, persist, and delete custom Dhikrs', () => {
    component.handleSaveCustomDhikr({
      name: 'Astaghfirullah',
      arabicText: 'أَسْتَغْفِرُ ٱللَّٰهَ',
      translation: 'I seek forgiveness from Allah',
      targetCount: 100
    });
    fixture.detectChanges();

    expect(component.tasbihs().length).toBe(4);
    const created = component.selectedTasbih();
    expect(created?.name).toBe('Astaghfirullah');
    expect(created?.isCustom).toBeTrue();
    expect(created?.targetCount).toBe(100);

    component.handleSaveCustomDhikr({
      id: created!.id,
      name: 'Istighfar Daily',
      arabicText: 'أَسْتَغْفِرُ ٱللَّٰهَ',
      translation: 'Updated meaning',
      targetCount: 0
    });
    fixture.detectChanges();

    expect(component.selectedTasbih()?.name).toBe('Istighfar Daily');
    expect(component.selectedTasbih()?.targetCount).toBe(0);

    component.handleDeleteCustomDhikr(created!.id);
    fixture.detectChanges();

    expect(component.tasbihs().length).toBe(3);
    expect(component.selectedTasbih()?.id).toBe('1');
  });

  it('should reset the active counter back to zero', () => {
    component.increment();
    component.increment();
    expect(component.selectedTasbih()?.count).toBe(2);

    component.resetCounter();
    fixture.detectChanges();

    expect(component.selectedTasbih()?.count).toBe(0);
    expect(component.isCountingComplete()).toBeFalse();
  });

  it('should toggle vibration preference and handle corrupted storage gracefully', () => {
    expect(component.isVibrationEnabled()).toBeTrue();

    component.toggleVibration();
    expect(component.isVibrationEnabled()).toBeFalse();
    expect(localStorage.getItem('tasbih_vibration')).toBe('false');

    localStorage.setItem('tasbih_vibration', 'not-valid-json');
    component.ngOnInit();
    expect(component.isVibrationEnabled()).toBeTrue();
  });
});
