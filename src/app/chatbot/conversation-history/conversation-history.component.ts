import { DatePipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, PLATFORM_ID, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Conversation } from '../chatbot.model';

@Component({
  selector: 'app-conversation-history',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './conversation-history.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConversationHistoryComponent {
  private readonly platformId = inject(PLATFORM_ID);

  conversations = input.required<Conversation[]>();
  activeConversationId = input<string | null>(null);
  deletingConversationId = input<string | null>(null);
  isLoading = input<boolean>(false);
  errorMessage = input<string | null>(null);

  loadConversation = output<string>();
  deleteConversation = output<{ id: string; event: Event }>();
  startEditingTitle = output<{ id: string; title: string; event: Event }>();
  saveTitle = output<{ id: string; title: string; event: Event }>();
  newChat = output<void>();
  closeDrawer = output<void>();
  retryLoad = output<void>();

  titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  editingConversationId = signal<string | null>(null);
  editTitleControl = new FormControl<string>('', { nonNullable: true });

  onCloseDrawer(): void {
    this.editingConversationId.set(null);
    this.closeDrawer.emit();
  }

  onRetry(): void {
    this.retryLoad.emit();
  }

  onNewChat(): void {
    this.editingConversationId.set(null);
    this.newChat.emit();
  }

  onLoadConversation(id: string): void {
    if (this.editingConversationId() === id) return;
    this.loadConversation.emit(id);
  }

  onDeleteConversation(id: string, event: Event): void {
    event.stopPropagation();
    this.deleteConversation.emit({ id, event });
  }

  onStartEditingTitle(id: string, title: string, event: Event): void {
    event.stopPropagation();
    this.editingConversationId.set(id);
    this.editTitleControl.setValue(title);
    this.startEditingTitle.emit({ id, title, event });

    if (isPlatformBrowser(this.platformId)) {
      setTimeout(() => {
        const inputEl = this.titleInput()?.nativeElement;
        if (inputEl) {
          inputEl.focus();
          inputEl.select();
        }
      }, 0);
    }
  }

  onTitleKeydown(id: string, event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.cancelEdit();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      this.commitTitleSave(id, event);
    }
  }

  commitTitleSave(id: string, event: Event): void {
    event.stopPropagation();
    const trimmed = this.editTitleControl.value.trim();
    if (trimmed) {
      this.saveTitle.emit({ id, title: trimmed, event });
    }
    this.editingConversationId.set(null);
  }

  cancelEdit(event?: Event): void {
    event?.stopPropagation();
    this.editingConversationId.set(null);
  }
}
