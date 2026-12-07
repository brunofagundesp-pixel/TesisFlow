import { ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-reacao-picker',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="reacao-picker">
      <button
        #triggerBtn
        type="button"
        class="reacao-trigger"
        [class.reacao-trigger--chat]="variante === 'chat'"
        [class.reacao-trigger--active]="aberto || (!sempreIconeGenerico && !!active)"
        (click)="alternar()"
        aria-label="Escolher reação"
        title="Reagir">
        @if (!sempreIconeGenerico && active) {
          <span>{{ active }}</span>
        } @else {
          <mat-icon>add_reaction</mat-icon>
        }
      </button>
      @if (aberto) {
        <div
          #opcoesEl
          class="reacao-opcoes"
          [style.top.px]="popupTop"
          [style.left.px]="popupLeft"
          (click)="$event.stopPropagation()">
          @for (emoji of emojis; track emoji) {
            <button
              type="button"
              class="reacao-opcao"
              [class.reacao-opcao--active]="active === emoji"
              (click)="escolher(emoji, $event)"
              [title]="emoji">{{ emoji }}</button>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .reacao-picker { position: relative; display: inline-flex; align-items: center; }
    .reacao-trigger { width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 50%; background: transparent; color: var(--tf-text-muted); cursor: pointer; padding: 0; transition: background 0.12s, color 0.12s; }
    .reacao-trigger:hover, .reacao-trigger--active { background: var(--tf-surface-hover); color: var(--tf-primary); }
    .reacao-trigger mat-icon { font-size: 17px; width: 17px; height: 17px; }
    .reacao-trigger--chat { width: 30px; height: 30px; background: var(--tf-surface-hover); }
    .reacao-trigger--chat mat-icon { font-size: 1.05rem; width: 1.05rem; height: 1.05rem; }
    .reacao-opcoes { position: fixed; z-index: 1200; display: flex; gap: 2px; padding: 4px 6px; border: 1px solid var(--tf-border); border-radius: 999px; background: var(--tf-surface); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18); }
    .reacao-opcao { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 50%; background: transparent; cursor: pointer; font-size: 16px; padding: 0; transition: background 0.1s, transform 0.1s; }
    .reacao-opcao:hover { background: var(--tf-surface-hover); transform: scale(1.15); }
    .reacao-opcao--active { background: var(--tf-primary-light, var(--tf-surface-hover)); }
  `],
})
export class ReacaoPickerComponent implements OnDestroy {
  private el = inject(ElementRef<HTMLElement>);
  private cdr = inject(ChangeDetectorRef);

  @Input() emojis: string[] = [];
  @Input() active = '';
  @Input() sempreIconeGenerico = false;
  @Input() variante: 'padrao' | 'chat' = 'padrao';
  @Output() selecionar = new EventEmitter<string>();

  @ViewChild('triggerBtn') triggerBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('opcoesEl') opcoesEl?: ElementRef<HTMLElement>;

  aberto = false;
  popupTop = 0;
  popupLeft = 0;
  private scrollRegistrado = false;

  private readonly aoRolar = () => {
    if (this.aberto) {
      this.fechar();
    }
  };

  ngOnDestroy(): void {
    this.desregistrarScroll();
  }

  alternar(): void {
    if (this.aberto) {
      this.fechar();
      return;
    }
    this.posicionarPopup(this.emojis.length * 32 + 12, 40);
    this.aberto = true;
    this.registrarScroll();
    this.cdr.detectChanges();

    const popup = this.opcoesEl?.nativeElement;
    if (popup) {
      this.posicionarPopup(popup.offsetWidth || (this.emojis.length * 32 + 12), popup.offsetHeight || 40);
      this.cdr.detectChanges();
    }
  }

  escolher(emoji: string, event: MouseEvent): void {
    event.stopPropagation();
    this.selecionar.emit(emoji);
    this.fechar();
  }

  fechar(): void {
    this.aberto = false;
    this.desregistrarScroll();
    this.cdr.detectChanges();
  }

  @HostListener('document:click', ['$event'])
  aoClicarFora(event: MouseEvent): void {
    if (this.aberto && !this.el.nativeElement.contains(event.target as Node)) {
      this.fechar();
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  aoPressionarEsc(event: KeyboardEvent): void {
    if (this.aberto) {
      event.preventDefault();
      event.stopPropagation();
      this.fechar();
    }
  }

  private registrarScroll(): void {
    if (this.scrollRegistrado) return;
    document.addEventListener('scroll', this.aoRolar, true);
    this.scrollRegistrado = true;
  }

  private desregistrarScroll(): void {
    if (!this.scrollRegistrado) return;
    document.removeEventListener('scroll', this.aoRolar, true);
    this.scrollRegistrado = false;
  }

  private posicionarPopup(width: number, height: number): void {
    const btn = this.triggerBtn?.nativeElement;
    if (!btn) return;

    const btnRect = btn.getBoundingClientRect();
    const container = btn.closest('.chat-mensagens, .modal-body, .sidebar-body, .col-main') as HTMLElement | null;
    const bounds = container
      ? container.getBoundingClientRect()
      : { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight };

    const margin = 8;
    const minLeft = Math.max(margin, bounds.left + margin);
    const maxLeft = Math.min(window.innerWidth - width - margin, bounds.right - width - margin);
    const idealLeft = btnRect.left + btnRect.width / 2 - width / 2;
    this.popupLeft = Math.max(minLeft, Math.min(idealLeft, Math.max(minLeft, maxLeft)));

    let top = btnRect.top - height - 6;
    if (top < Math.max(margin, bounds.top + margin)) {
      top = btnRect.bottom + 6;
    }
    this.popupTop = top;
  }
}
