import { Component, EventEmitter, Input, OnChanges, SimpleChanges, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ChecklistItem } from '../../core/models';
import { TarefaService } from './tarefa.service';

@Component({
  selector: 'app-checklist-tarefa',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatIconModule],
  template: `
    <div class="checklist-bloco">
      <header class="checklist-header">
        <div class="checklist-titulo">
          <mat-icon>checklist</mat-icon>
          <h3>Checklist</h3>
          @if (!carregando()) {
            <span class="checklist-count">{{ itens().length }}</span>
          }
        </div>
      </header>

      <section class="checklist">
        @if (carregando()) {
          <p class="checklist-vazio">Carregando...</p>
        } @else {
          <div class="checklist-lista">
            @for (item of itens(); track item.id) {
              <div class="checklist-item" [class.checklist-item--feito]="item.concluido">
                <input
                  type="checkbox"
                  [checked]="item.concluido"
                  [disabled]="somenteLeitura || atualizando().has(item.id)"
                  (change)="alternar(item, $event)" />
                <span class="checklist-texto" [class.checklist-texto--feito]="item.concluido">{{ item.texto }}</span>
                <button type="button" class="checklist-remover" (click)="remover(item)" matTooltip="Remover">
                  <mat-icon>close</mat-icon>
                </button>
              </div>
            } @empty {
              <p class="checklist-vazio">Nenhum item. Adicione um abaixo.</p>
            }
          </div>

          @if (!somenteLeitura) {
          <div class="checklist-adicionar">
            <input
              type="text"
              class="checklist-input"
              placeholder="Novo item..."
              [(ngModel)]="novoTexto"
              (keyup.enter)="adicionar()" />
            <button mat-stroked-button type="button" (click)="adicionar()" [disabled]="!novoTexto.trim() || salvando()">
              <mat-icon>add</mat-icon>
              Adicionar
            </button>
          </div>
          }
        }
      </section>
    </div>
  `,
  styles: [`
    .checklist-bloco { margin-bottom: 1rem; }
    .checklist-header {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      margin-bottom: 0.6rem;
      flex-wrap: wrap;
    }
    .checklist-titulo {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex: 1;
      min-width: 0;
    }
    .checklist-titulo h3 { margin: 0; font-size: 1rem; font-weight: 600; }
    .checklist-titulo mat-icon { font-size: 20px; width: 20px; height: 20px; color: var(--tf-primary, #1976d2); }
    .checklist-count {
      background: var(--tf-primary, #1976d2);
      color: #fff;
      border-radius: 999px;
      font-size: 0.7rem;
      padding: 0 0.45rem;
      min-width: 1.2rem;
      text-align: center;
    }
    .checklist {
      border: 1px solid var(--tf-border);
      border-radius: 12px;
      background: var(--tf-surface);
      padding: 0.9rem 1rem;
    }
    .checklist-lista {
      max-height: calc(5 * 2.2rem);
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      margin-bottom: 0.6rem;
    }
    .checklist-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.3rem 0.2rem;
      border-radius: 6px;
    }
    .checklist-item input[type="checkbox"] { width: 16px; height: 16px; cursor: pointer; }
    .checklist-texto { flex: 1; font-size: 0.9rem; }
    .checklist-texto--feito { text-decoration: line-through; opacity: 0.6; }
    .checklist-remover {
      border: none; background: transparent; cursor: pointer;
      color: var(--tf-text-secondary, #888); padding: 0;
      display: inline-flex; align-items: center;
    }
    .checklist-remover mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .checklist-vazio { color: var(--tf-text-secondary, #888); font-size: 0.85rem; margin: 0.2rem 0; }
    .checklist-adicionar {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }
    .checklist-input {
      flex: 1;
      border: 1px solid var(--tf-border);
      border-radius: 8px;
      padding: 0.4rem 0.6rem;
      font-size: 0.9rem;
      background: var(--tf-surface);
      color: var(--tf-text-primary);
    }
  `],
})
export class ChecklistTarefaComponent implements OnChanges {
  @Input() tarefa!: { id: number };
  @Input() somenteLeitura = false;

  itens = signal<ChecklistItem[]>([]);
  carregando = signal(true);
  atualizando = signal<Set<number>>(new Set());
  salvando = signal(false);
  novoTexto = '';

  constructor(private tarefaService: TarefaService, private snackbar: MatSnackBar) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tarefa'] && this.tarefa?.id) {
      this.carregar();
    }
  }

  carregar(): void {
    this.carregando.set(true);
    this.tarefaService.listarChecklist(this.tarefa.id).subscribe({
      next: (lista) => {
        this.itens.set(lista ?? []);
        this.carregando.set(false);
      },
      error: () => {
        this.itens.set([]);
        this.carregando.set(false);
      },
    });
  }

  adicionar(): void {
    const texto = this.novoTexto.trim();
    if (!texto) return;
    this.salvando.set(true);
    this.tarefaService.criarChecklistItem(this.tarefa.id, texto).subscribe({
      next: (item) => {
        this.itens.update(lista => [...lista, item]);
        this.novoTexto = '';
        this.salvando.set(false);
      },
      error: () => {
        this.salvando.set(false);
        this.snackbar.open('Não foi possível adicionar o item.', 'OK', { duration: 3000 });
      },
    });
  }

  alternar(item: ChecklistItem, event: Event): void {
    const concluido = (event.target as HTMLInputElement).checked;
    const anterior = item.concluido;
    item.concluido = concluido;
    this.atualizando.update(ids => new Set(ids).add(item.id));
    this.tarefaService.atualizarChecklistItem(item.id, { concluido }).subscribe({
      next: () => this.atualizando.update(ids => {
        const proximo = new Set(ids);
        proximo.delete(item.id);
        return proximo;
      }),
      error: () => {
        item.concluido = anterior;
        this.atualizando.update(ids => {
          const proximo = new Set(ids);
          proximo.delete(item.id);
          return proximo;
        });
        this.snackbar.open('Não foi possível atualizar o item.', 'OK', { duration: 3000 });
      },
    });
  }

  remover(item: ChecklistItem): void {
    this.tarefaService.excluirChecklistItem(item.id).subscribe({
      next: () => this.itens.update(lista => lista.filter(i => i.id !== item.id)),
      error: () => this.snackbar.open('Não foi possível remover o item.', 'OK', { duration: 3000 }),
    });
  }
}
