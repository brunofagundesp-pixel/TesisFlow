import { Component, Inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

export interface NovidadeItem {
  titulo: string;
  descricao: string;
  dica?: string;
  icone: string; // material icon name
  cor: string;
}

export const NOVIDADES_ATUAIS: NovidadeItem[] = [
  { titulo: 'Central de notificações', descricao: 'Nova central com filtros por tipo (incluindo "Alterações" de status), status da tarefa, ordenação e agrupamento por período, com itens compactos e skeleton de carregamento.', dica: 'Use a aba "Alterações" para ver mudanças de status.', icone: 'notifications', cor: '#3b82f6' },
  { titulo: 'Para você → Comentários', descricao: 'Aba "Comentários" mostra só comentários novos não respondidos; os já respondidos aparecem via filtro. Contador e badge atualizam em tempo real.', dica: 'Responda para tirar da lista de pendentes.', icone: 'mark_chat_unread', cor: '#10b981' },
  { titulo: 'Checklist independente', descricao: 'Checklist próprio da tarefa, com texto simples, altura limitada a ~5 linhas e rolagem. Fica ao lado das subtarefas ocupando 6 colunas.', dica: 'Adicione itens rapidamente com Enter.', icone: 'checklist', cor: '#8b5cf6' },
  { titulo: 'Subtarefas e checklist lado a lado', descricao: 'Subtarefas em lista detalhada e checklist independente lado a lado no modal, na página e no drawer.', dica: 'Em telas pequenas eles empilham em largura total.', icone: 'view_column', cor: '#f59e0b' },
  { titulo: 'Página /tarefas/:chave', descricao: 'Página dedicada da tarefa com campo de responsáveis e navegação fluida entre tarefas sem travar.', dica: 'Clique na chave da tarefa para abrir.', icone: 'open_in_new', cor: '#ec4899' },
  { titulo: '@menção por teclado', descricao: 'No editor de comentário, navegue as sugestões com setas e selecione com Enter; o cursor fica à frente da menção.', dica: 'Digite @ para mencionar alguém.', icone: 'alternate_email', cor: '#6366f1' },
  { titulo: 'Comentários em tempo real', descricao: 'Novos comentários disparam notificação instantânea com som e atualizam o contador de "Para você".', dica: 'Mantenha o som ativo para não perder nada.', icone: 'campaign', cor: '#f97316' },
  { titulo: 'Cards de comentário em masonry', descricao: 'Comentários exibidos em 2 colunas estilo Pinterest, com altura que cresce conforme o conteúdo.', dica: 'Visualize mais comentários de uma vez.', icone: 'dashboard', cor: '#14b8a6' },
  { titulo: 'Segurança de edição', descricao: 'Apenas o criador, os responsáveis e administradores podem alterar status, campos, anexos, checklist e subtarefas.', dica: 'Outros usuários veem a tarefa em modo leitura.', icone: 'lock', cor: '#0ea5e9' },
  { titulo: 'Busca por colégio no kanban', descricao: 'A pesquisa do kanban (e do dashboard admin) agora também encontra tarefas pelo nome do colégio.', dica: 'Digite o nome do colégio para filtrar.', icone: 'search', cor: '#7c3aed' },
];

@Component({
  selector: 'app-novidades-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatProgressBarModule],
  template: `
    <div class="novidades-wrap">
      <div class="novidades-header">
        <mat-icon class="header-icon">celebration</mat-icon>
        <h2>O que há de novo</h2>
        <span class="contador">{{ indice() + 1 }} / {{ itens.length }}</span>
      </div>

      <mat-progress-bar mode="determinate" [value]="progresso()"></mat-progress-bar>

      <div class="novidade-slide" [style.--cor]="itemAtual().cor">
        <div class="novidade-icone">
          <mat-icon>{{ itemAtual().icone }}</mat-icon>
        </div>
        <h3>{{ itemAtual().titulo }}</h3>
        <p>{{ itemAtual().descricao }}</p>
        @if (itemAtual().dica) {
          <div class="novidade-dica">
            <mat-icon>lightbulb</mat-icon>
            <span>{{ itemAtual().dica }}</span>
          </div>
        }
      </div>

      <div class="novidades-dots">
        @for (n of itens; track $index) {
          <button class="dot" [class.active]="$index === indice()" (click)="ir($index)"></button>
        }
      </div>

      <mat-dialog-actions align="end" class="novidades-actions">
        <button mat-button (click)="anterior()" [disabled]="indice() === 0">Anterior</button>
        @if (indice() < itens.length - 1) {
          <button mat-flat-button color="primary" (click)="proximo()">Próximo</button>
        } @else {
          <button mat-stroked-button (click)="naoMostrarNovamente()">Não mostrar novamente</button>
          <button mat-flat-button color="primary" (click)="fechar()">Entendi</button>
        }
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .novidades-wrap { padding: 0.5rem 0.25rem; }
    .novidades-header { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem; }
    .novidades-header h2 { margin: 0; flex: 1; font-size: 1.25rem; font-weight: 700; }
    .header-icon { color: var(--tf-primary, #3b82f6); }
    .contador { font-size: 0.8rem; color: var(--tf-text-muted, #666); }
    .novidade-slide { text-align: center; padding: 1.5rem 1rem; animation: fadeIn .25s ease; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(8px);} to { opacity:1; transform: translateY(0);} }
    .novidade-icone { width: 72px; height: 72px; margin: 0 auto 1rem; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--cor, #3b82f6) 15%, transparent); color: var(--cor, #3b82f6); }
    .novidade-icone mat-icon { font-size: 2.2rem; width: 2.2rem; height: 2.2rem; }
    .novidade-slide h3 { margin: 0 0 0.5rem; font-size: 1.15rem; font-weight: 600; }
    .novidade-slide p { margin: 0 0 1rem; font-size: 0.95rem; color: var(--tf-text-body, #444); line-height: 1.5; }
    .novidade-dica { display: inline-flex; align-items: center; gap: 0.4rem; background: var(--tf-surface-soft, #f3f4f6); padding: 0.5rem 0.75rem; border-radius: 8px; font-size: 0.8rem; color: var(--tf-text-muted, #666); }
    .novidade-dica mat-icon { font-size: 1rem; width: 1rem; height: 1rem; color: #f59e0b; }
    .novidades-dots { display: flex; justify-content: center; gap: 0.4rem; margin: 0.5rem 0; }
    .dot { width: 8px; height: 8px; border-radius: 50%; border: none; background: var(--tf-border, #ddd); cursor: pointer; padding: 0; }
    .dot.active { background: var(--tf-primary, #3b82f6); width: 20px; border-radius: 4px; }
    .novidades-actions { margin-top: 0.5rem; }
  `],
})
export class NovidadesDialogComponent {
  itens = NOVIDADES_ATUAIS;
  indice = signal(0);

  constructor(
    private dialogRef: MatDialogRef<NovidadesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) {}

  get itemAtual() {
    return () => this.itens[this.indice()];
  }

  get progresso() {
    return () => ((this.indice() + 1) / this.itens.length) * 100;
  }

  proximo() { if (this.indice() < this.itens.length - 1) this.indice.set(this.indice() + 1); }
  anterior() { if (this.indice() > 0) this.indice.set(this.indice() - 1); }
  ir(i: number) { this.indice.set(i); }
  private marcarVisto() {
    const versao = this.data?.versao;
    if (!versao) return;
    try { localStorage.setItem('tesisflow_novidades_vistas', versao); } catch {}
  }
  fechar() { this.marcarVisto(); this.dialogRef.close(); }
  naoMostrarNovamente() { this.marcarVisto(); this.dialogRef.close(); }
}