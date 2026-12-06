import { DatePipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, input, OnDestroy, output, PLATFORM_ID, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChatbotMessage } from '../chatbot.model';

export interface StarterPrompt {
  category: string;
  prompt: string;
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    category: 'Qur\'ān & Reflection',
    prompt: 'What are the key lessons from Surah Al-Fatiha?'
  },
  {
    category: 'Salah & Worship',
    prompt: 'How do I pray Witr and what is its ruling?'
  },
  {
    category: 'Daily Duas',
    prompt: 'Share authentic morning and evening adhkar with meanings.'
  },
  {
    category: 'Hadith & Character',
    prompt: 'What does the Sunnah teach about patience and gratitude?'
  }
];

@Component({
  selector: 'app-chat-messages',
  imports: [DatePipe, RouterLink],
  templateUrl: './chat-messages.component.html',
  styleUrl: './chat-messages.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatMessagesComponent implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  messages = input.required<ChatbotMessage[]>();
  isThinking = input<boolean>(false);
  isLoadingMessages = input<boolean>(false);
  isAuthenticated = input<boolean>(false);

  selectPrompt = output<string>();

  chatContainer = viewChild<ElementRef<HTMLElement>>('chatContainer');

  readonly starterPrompts = STARTER_PROMPTS;
  readonly copiedMessageIndex = signal<number | null>(null);
  readonly isScrolledUp = signal<boolean>(false);

  constructor() {
    effect(() => {
      const msgs = this.messages();
      const thinking = this.isThinking();
      if ((msgs.length > 0 || thinking) && isPlatformBrowser(this.platformId)) {
        setTimeout(() => this.scrollToBottom(), 50);
      } else if (msgs.length === 0) {
        this.isScrolledUp.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
  }

  onSelectPrompt(prompt: string): void {
    this.selectPrompt.emit(prompt);
  }

  onContainerScroll(): void {
    const container = this.chatContainer()?.nativeElement;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    this.isScrolledUp.set(distanceFromBottom > 120);
  }

  scrollToBottom(smooth = false): void {
    const container = this.chatContainer()?.nativeElement;
    if (!container) return;
    if (smooth && typeof container.scrollTo === 'function') {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    } else {
      container.scrollTop = container.scrollHeight;
    }
    this.isScrolledUp.set(false);
  }

  async copyMessage(index: number, htmlContent: string): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !navigator.clipboard) return;
    const plainText = this.extractPlainText(htmlContent);
    if (!plainText) return;

    try {
      await navigator.clipboard.writeText(plainText);
      this.copiedMessageIndex.set(index);
      if (this.copyResetTimer) {
        clearTimeout(this.copyResetTimer);
      }
      this.copyResetTimer = setTimeout(() => {
        this.copiedMessageIndex.set(null);
      }, 2000);
    } catch {
      // Ignore clipboard write errors if permission is denied
    }
  }

  private extractPlainText(html: string): string {
    if (!html) return '';
    try {
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      return (parsed.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
    } catch {
      return html.replace(/<[^>]*>/g, '').trim();
    }
  }
}
