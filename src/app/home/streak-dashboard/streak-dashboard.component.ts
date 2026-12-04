import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { ReadStreakService } from '../../service/read-streak.service';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-streak-dashboard',
  imports: [ConfirmDialogComponent],
  templateUrl: './streak-dashboard.component.html',
  styleUrl: './streak-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StreakDashboardComponent {
  private readonly readStreakService = inject(ReadStreakService);

  readonly confirmDialog = viewChild<ConfirmDialogComponent>('confirmDialog');
  readonly streakStats = computed(() => this.readStreakService.streakStats());

  formatLastReadDate(): string {
    const lastRead = this.streakStats().lastReadDate;
    if (!lastRead) return 'Never';

    const [year, month, day] = lastRead.split('-');
    const lastReadDate = new Date(Number(year), Number(month) - 1, Number(day));

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = today.getTime() - lastReadDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  }

  getMotivationalMessage(): string {
    const streak = this.streakStats().currentStreak;

    if (streak === 0) {
      return 'Start your reading journey today.';
    } else if (streak === 1) {
      return 'Great start. Return tomorrow to build your streak.';
    } else if (streak < 7) {
      return `${streak} days strong. Keep the momentum going.`;
    } else if (streak < 30) {
      return `${streak}-day streak. Steady daily reading builds lasting habits.`;
    } else if (streak < 100) {
      return `${streak}-day streak. Consistent dedication every day.`;
    } else {
      return `${streak}-day streak. May Allah reward your consistency.`;
    }
  }

  resetStreak(): void {
    this.confirmDialog()?.show();
  }

  onConfirmReset(): void {
    this.readStreakService.resetStreak();
  }
}
