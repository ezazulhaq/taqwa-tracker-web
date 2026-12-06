import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, OnDestroy, OnInit, PLATFORM_ID, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HeaderService } from '../header/header.service';
import { AuthService } from '../service/auth.service';
import { ChatbotService } from '../service/chatbot.service';
import { ChatMessagesComponent } from './chat-messages/chat-messages.component';
import { ChatbotMessage, Conversation } from './chatbot.model';
import { ConversationHistoryComponent } from './conversation-history/conversation-history.component';

@Component({
  selector: 'app-chatbot',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ConversationHistoryComponent,
    ChatMessagesComponent
  ],
  templateUrl: './chatbot.component.html',
  styleUrl: './chatbot.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-chat-viewport',
    '(document:keydown.escape)': 'onEscapeKey()'
  }
})
export class ChatbotComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly headerService = inject(HeaderService);
  private readonly chatbotService = inject(ChatbotService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  chatMessagesComponent = viewChild(ChatMessagesComponent);
  composerInput = viewChild<ElementRef<HTMLTextAreaElement>>('composerInput');

  readonly isAuthenticated = computed(() => this.authService.isAuthenticated());

  readonly isConversationMenuVisible = signal<boolean>(false);
  readonly isLoadingConversations = signal<boolean>(false);
  readonly conversationsError = signal<string | null>(null);
  readonly isLoadingMessages = signal<boolean>(false);

  readonly messages = signal<ChatbotMessage[]>([]);
  readonly conversations = signal<Conversation[]>([]);
  readonly activeConversationId = signal<string | null>(null);
  readonly activeConversationTitle = signal<string>('Islamic Guidance');

  readonly isChatRequested = signal<boolean>(false);
  readonly deletingConversationId = signal<string | null>(null);

  readonly messageControl = new FormControl<string>('', { nonNullable: true });
  private readonly messageText = toSignal(this.messageControl.valueChanges, { initialValue: '' });
  readonly canSend = computed(() => this.messageText().trim().length > 0 && !this.isChatRequested());

  ngOnInit(): void {
    this.headerService.isMobileNavHidden.set(true);
  }

  ngOnDestroy(): void {
    this.headerService.isMobileNavHidden.set(false);
  }

  onEscapeKey(): void {
    if (this.isConversationMenuVisible()) {
      this.isConversationMenuVisible.set(false);
    }
  }

  onComposerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  resizeComposer(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const textarea = this.composerInput()?.nativeElement;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 136)}px`;
  }

  private resetComposer(): void {
    this.messageControl.setValue('');
    if (!isPlatformBrowser(this.platformId)) return;
    const textarea = this.composerInput()?.nativeElement;
    if (textarea) {
      textarea.style.height = 'auto';
    }
  }

  onSelectStarterPrompt(prompt: string): void {
    if (!this.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    this.sendMessage(prompt);
  }

  sendMessage(overrideMessage?: string): void {
    if (this.isChatRequested()) return;

    const rawText = overrideMessage ?? this.messageControl.value;
    const trimmed = rawText.trim();
    if (!trimmed) return;

    if (!this.isAuthenticated()) {
      this.addAssistantMessage('Please sign in to ask questions and save your conversation history.');
      return;
    }

    if (this.messages().length === 0 && !this.activeConversationId()) {
      const previewTitle = trimmed.length > 42 ? `${trimmed.slice(0, 42)}…` : trimmed;
      this.activeConversationTitle.set(previewTitle);
    }

    this.isChatRequested.set(true);
    this.addUserMessage(trimmed);

    if (overrideMessage === undefined) {
      this.resetComposer();
    }

    this.chatbotService.queryIslam(trimmed).subscribe({
      next: (response) => {
        this.activeConversationId.set(response.conversation_id || this.chatbotService.getConversationId());
        this.addAssistantMessage(response.content, response.created_at);
        this.isChatRequested.set(false);
        this.scrollToBottom();
      },
      error: (error) => {
        console.error('Error:', error);
        this.addAssistantMessage('Sorry, I could not reach the assistant right now. Please try again.');
        this.isChatRequested.set(false);
        this.scrollToBottom();
      }
    });
  }

  clearChat(): void {
    this.messages.set([]);
    this.activeConversationId.set(null);
    this.activeConversationTitle.set('Islamic Guidance');
    this.isLoadingMessages.set(false);
    this.isConversationMenuVisible.set(false);
    this.chatbotService.clearConversation();
    this.resetComposer();

    if (isPlatformBrowser(this.platformId)) {
      setTimeout(() => this.composerInput()?.nativeElement.focus(), 0);
    }
  }

  toggleConversationMenu(): void {
    const nextOpen = !this.isConversationMenuVisible();
    this.isConversationMenuVisible.set(nextOpen);
    if (nextOpen && this.isAuthenticated()) {
      this.loadConversations();
    }
  }

  closeConversationMenu(): void {
    this.isConversationMenuVisible.set(false);
  }

  loadConversations(): void {
    this.isLoadingConversations.set(true);
    this.conversationsError.set(null);

    this.chatbotService.getConversations().subscribe({
      next: (conversations) => {
        this.conversations.set(conversations);
        this.isLoadingConversations.set(false);
      },
      error: (error) => {
        console.error('Failed to load conversations:', error);
        this.conversationsError.set('Unable to load your conversations right now.');
        this.isLoadingConversations.set(false);
      }
    });
  }

  loadConversationMessages(conversationId: string): void {
    const selected = this.conversations().find(c => c.id === conversationId);
    this.activeConversationId.set(conversationId);
    this.activeConversationTitle.set(selected?.title || 'Islamic Guidance');
    this.isConversationMenuVisible.set(false);
    this.isLoadingMessages.set(true);

    this.chatbotService.getConversationMessages(conversationId).subscribe({
      next: (messages) => {
        const chatMessages: ChatbotMessage[] = messages.map(msg => ({
          role: msg.role,
          content: msg.role === 'assistant' ? this.chatbotService.convertToHtml(msg.content) : msg.content,
          created_at: msg.created_at
        }));
        this.messages.set(chatMessages);
        this.chatbotService.setConversationId(conversationId);
        this.isLoadingMessages.set(false);
        this.scrollToBottom();
      },
      error: (error) => {
        console.error('Failed to load conversation messages:', error);
        this.isLoadingMessages.set(false);
      }
    });
  }

  deleteConversation(conversationId: string, event: Event): void {
    event.stopPropagation();
    this.deletingConversationId.set(conversationId);

    this.chatbotService.deleteConversation(conversationId).subscribe({
      next: () => {
        this.conversations.update(list => list.filter(c => c.id !== conversationId));
        this.deletingConversationId.set(null);
        if (this.activeConversationId() === conversationId) {
          this.messages.set([]);
          this.activeConversationId.set(null);
          this.activeConversationTitle.set('Islamic Guidance');
          this.chatbotService.clearConversation();
        }
      },
      error: (error) => {
        console.error('Failed to delete conversation:', error);
        this.deletingConversationId.set(null);
      }
    });
  }

  handleTitleEdit(_data: { id: string; title: string; event: Event }): void {
    // Handled inline in ConversationHistoryComponent
  }

  handleSaveTitle(data: { id: string; title: string; event: Event }): void {
    this.chatbotService.renameConversation(data.id, data.title).subscribe({
      next: () => {
        this.conversations.update(list =>
          list.map(c => (c.id === data.id ? { ...c, title: data.title } : c))
        );
        if (this.activeConversationId() === data.id) {
          this.activeConversationTitle.set(data.title);
        }
      },
      error: (error) => {
        console.error('Failed to rename conversation:', error);
      }
    });
  }

  private addUserMessage(content: string): void {
    this.messages.update(messages => [
      ...messages,
      { role: 'user', content, created_at: new Date().toISOString() }
    ]);
  }

  private addAssistantMessage(content: string, createdAt?: string): void {
    this.messages.update(messages => [
      ...messages,
      { role: 'assistant', content, created_at: createdAt || new Date().toISOString() }
    ]);
  }

  private scrollToBottom(): void {
    this.chatMessagesComponent()?.scrollToBottom();
  }
}
