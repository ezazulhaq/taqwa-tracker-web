import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StreakDashboardComponent } from './streak-dashboard.component';
import { ReadStreakService } from '../../service/read-streak.service';
import { signal } from '@angular/core';

describe('StreakDashboardComponent', () => {
  let component: StreakDashboardComponent;
  let fixture: ComponentFixture<StreakDashboardComponent>;

  const mockReadStreakService = {
    streakStats: signal({
      currentStreak: 5,
      longestStreak: 10,
      totalDaysRead: 20,
      totalItemsRead: 50,
      lastReadDate: '2023-10-26',
      readingHistory: []
    }),
    resetStreak: jasmine.createSpy('resetStreak')
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StreakDashboardComponent],
      providers: [
        { provide: ReadStreakService, useValue: mockReadStreakService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(StreakDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display streak metrics', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const textContent = compiled.textContent || '';
    expect(textContent).toContain('5');
    expect(textContent).toContain('10');
    expect(textContent).toContain('20');
  });
});
