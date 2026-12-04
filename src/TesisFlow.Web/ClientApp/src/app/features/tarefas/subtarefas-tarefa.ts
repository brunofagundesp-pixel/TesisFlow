import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthUrlPipe } from '../../core/auth-url';
import { AuthService } from '../../core/services/auth.service';
import { StatusTarefa, Tarefa, TarefaSave } from '../../core/models';
import { GlobalTaskDialogComponent } from '../../shared/global-task-dialog';
import { ProjetoService } from '../projetos/projeto.service';
import { TarefaService } from './tarefa.service';

const STATUS_ICONES: Record<number, string> = {
  [StatusTarefa.Backlog]: 'inbox',
  [StatusTarefa.Fazer]: 'radio_button_unchecked',
  [StatusTarefa.Andamento]: 'timelapse',
  [StatusTarefa.Revisao]: 'rate_review',
  [StatusTarefa.Feito]: 'check_circle',
  [StatusTarefa.Cancelado]: 'cancel',
};

const STATUS_LABELS: Record<number, string> = {
  [StatusTarefa.Backlog]: 'Backlog',
  [StatusTarefa.Fazer]: 'A Fazer',
  [StatusTarefa.Andamento]: 'Em Andamento',
  [StatusTarefa.Revisao]: 'Revisão',
  [StatusTarefa.Feito]: 'Concluído',
  [StatusTarefa.Cancelado]: 'Cancelado',
};

@Component({
  selector: 'app-subtarefas-tarefa',
  standalone: true,
  imports: [DatePipe, MatButtonModule, MatIconModule, MatTooltipModule, AuthUrlPipe],
  template: `
    <div class="subtarefas-bloco">
      <header class="subtarefas-header">
        <div class="subtarefas-titulo">
          <mat-icon>account_tree</mat-icon>
          <h3>Subtarefas</h3>
          @if (!carregando) {
            <span class="subtarefas-count">{{ subtarefas.length }}</span>
          }
        </div>
        @if (!somenteLeitura) {
          <button mat-stroked-button type="button" class="subtarefas-nova" (click)="criarSubtarefa()">
          <mat-icon>add</mat-icon>
          Nova subtarefa
        </button>
        }
      </header>

      <section class="subtarefas">
      @if (carregando) {
        <p class="subtarefas-vazio">Carregando...</p>
      } @else if (!subtarefas.length) {
        <p class="subtarefas-vazio">Nenhuma subtarefa ainda. Crie uma para dividir esta tarefa em partes.</p>
      } @else {
        <div class="subtarefas-lista">
          @for (s of subtarefas; track s.id) {
            <button type="button" class="subtarefa-item" (click)="abrir.emit(s)">
              <mat-icon class="subtarefa-status" [class]="'s-' + s.status" [matTooltip]="statusLabel(s.status)">
                {{ statusIcone(s.status) }}
              </mat-icon>
              <span class="subtarefa-chave">{{ s.chave }}</span>
              <span class="subtarefa-titulo">{{ s.titulo }}</span>
              @if (s.dataEntrega) {
                <span class="subtarefa-data">{{ s.dataEntrega | date:'dd/MM' }}</span>
              }
              <span class="subtarefa-responsaveis">
                @for (r of s.responsaveis.slice(0, 3); track r.id) {
                  @if (r.foto) {
                    <img [src]="r.foto | authUrl" [alt]="r.nome" [matTooltip]="r.nome" />
                  } @else {
                    <span class="avatar-inicial" [matTooltip]="r.nome">{{ r.nome.charAt(0) }}</span>
                  }
                }
              </span>
            </button>
          }
        </div>
      }
      </section>
    </div>
  `,
  styles: [`
    .subtarefas {
      border: 1px solid var(--tf-border);
      border-radius: 12px;
      background: var(--tf-surface);
      padding: 0.9rem 1rem;
      margin-bottom: 1rem;
    }

    .subtarefas-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: nowrap;
      gap: 0.5rem 0.75rem;
      margin-bottom: 0.6rem;
      overflow: visible;
    }

    .subtarefas-titulo {
      flex-shrink: 1;
      min-width: 0;
    }

    .subtarefas-titulo {
      display: flex;
      align-items: center;
      gap: 0.4rem;

      mat-icon { font-size: 1.1rem; width: 1.1rem; height: 1.1rem; color: var(--tf-text-muted); }
      h3 { margin: 0; font-size: 0.9rem; font-weight: 600; color: var(--tf-text); }
    }

    .subtarefas-count {
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 9px;
      background: var(--tf-primary-light);
      color: var(--tf-primary);
      font-size: 0.72rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .subtarefas-nova {
      height: 32px;
      font-size: 0.76rem;

      mat-icon { font-size: 1rem; width: 1rem; height: 1rem; }
    }

    .subtarefas-checklist-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.76rem;
      color: var(--tf-text-muted);
      cursor: pointer;
      user-select: none;

      input[type='checkbox'] {
        width: 15px;
        height: 15px;
        accent-color: var(--tf-primary);
        cursor: pointer;
      }
    }

    .subtarefas-vazio {
      margin: 0.35rem 0 0.1rem;
      font-size: 0.8rem;
      color: var(--tf-text-muted);
    }

    .subtarefas-lista {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    /* Checklist simples: 5 linhas visiveis e rolagem interna depois disso. */
    .subtarefas-lista--checklist {
      max-height: 9.2rem;
      overflow-y: auto;
      padding-right: 0.2rem;
    }

    .subtarefa-check {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      padding: 0.3rem 0.3rem;
      border-radius: 8px;
      font-size: 0.82rem;
      line-height: 1.35;
      color: var(--tf-text);
      cursor: pointer;

      &:hover { background: var(--tf-hover); }

      input[type='checkbox'] {
        width: 16px;
        height: 16px;
        margin: 0.1rem 0 0;
        flex-shrink: 0;
        accent-color: var(--tf-primary);
        cursor: pointer;
      }
    }

    .subtarefa-check-texto {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;

      &--feita {
        color: var(--tf-text-muted);
        text-decoration: line-through;
      }
    }

    .subtarefa-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      width: 100%;
      padding: 0.4rem 0.35rem;
      border: none;
      border-radius: 8px;
      background: none;
      color: inherit;
      font-family: inherit;
      text-align: left;
      cursor: pointer;

      &:hover { background: var(--tf-hover); }
    }

    .subtarefa-status {
      font-size: 1rem;
      width: 1rem;
      height: 1rem;
      flex-shrink: 0;

      &.s-1 { color: #94a3b8; }
      &.s-2 { color: #3b82f6; }
      &.s-3 { color: #f59e0b; }
      &.s-4 { color: #8b5cf6; }
      &.s-5 { color: #16a34a; }
      &.s-6 { color: #ef4444; }
    }

    .subtarefa-chave {
      font-family: ui-monospace, monospace;
      font-size: 0.72rem;
      color: var(--tf-text-muted);
      flex-shrink: 0;
    }

    .subtarefa-titulo {
      flex: 1;
      min-width: 0;
      font-size: 0.82rem;
      color: var(--tf-text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .subtarefa-data {
      font-size: 0.72rem;
      color: var(--tf-text-muted);
      flex-shrink: 0;
    }

    .subtarefa-responsaveis {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;

      img,
      .avatar-inicial {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        border: 1.5px solid var(--tf-surface);
        object-fit: cover;
        margin-left: -5px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: var(--tf-primary-light);
        color: var(--tf-primary);
        font-size: 0.6rem;
        font-weight: 700;
      }

      img:first-child,
      .avatar-inicial:first-child { margin-left: 0; }
    }
  `],
})
export class SubtarefasTarefaComponent implements OnChanges {
  @Input() tarefa!: Tarefa;
  @Input() somenteLeitura = false;
  @Output() abrir = new EventEmitter<Tarefa>();
  @Output() criada = new EventEmitter<void>();

  subtarefas: Tarefa[] = [];
  carregando = false;

  constructor(
    private tarefaService: TarefaService,
    private projetoService: ProjetoService,
    private dialog: MatDialog,
    private auth: AuthService,
    private snackbar: MatSnackBar,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tarefa'] && this.tarefa?.id) {
      this.carregar();
    }
  }

  carregar(): void {
    this.carregando = true;
    this.tarefaService.listarSubtarefas(this.tarefa.id).subscribe({
      next: subtarefas => {
        this.subtarefas = subtarefas;
        this.carregando = false;
      },
      error: () => {
        this.subtarefas = [];
        this.carregando = false;
      },
    });
  }

  criarSubtarefa(): void {
    this.projetoService.obter(this.tarefa.projetoId).subscribe(projeto => {
      const colegio: { id: number; nome: string } | null = this.tarefa.colegioId
        ? { id: this.tarefa.colegioId, nome: this.tarefa.colegioNome || '' }
        : null;
      const responsavelIds = this.tarefa.responsaveis && this.tarefa.responsaveis.length
        ? this.tarefa.responsaveis.map(r => r.id)
        : [this.auth.usuario()?.id ?? 0];
      const dialogRef = this.dialog.open(GlobalTaskDialogComponent, {
        width: '640px',
        data: {
          criadorId: this.auth.usuario()?.id ?? 0,
          projetoId: this.tarefa.projetoId,
          projeto,
          status: this.tarefa.status,
          colegio,
          contatoNome: this.tarefa.contatoNome || '',
          responsavelIds,
        },
      });

      dialogRef.afterClosed().subscribe(resultado => {
        if (!resultado) return;

        const dto: TarefaSave = { ...resultado, tarefaPaiId: this.tarefa.id };
        this.tarefaService.criar(dto).subscribe({
          next: () => {
            this.snackbar.open('Subtarefa criada.', 'OK', { duration: 3000 });
            this.carregar();
            this.criada.emit();
          },
          error: () => this.snackbar.open('Não foi possível criar a subtarefa.', 'OK', { duration: 3000 }),
        });
      });
    });
  }


  statusIcone(status: StatusTarefa): string {
    return STATUS_ICONES[status] ?? 'radio_button_unchecked';
  }

  statusLabel(status: StatusTarefa): string {
    return STATUS_LABELS[status] ?? '';
  }
}
