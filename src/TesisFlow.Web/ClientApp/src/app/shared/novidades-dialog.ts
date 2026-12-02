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
  { titulo: 'Editor rico na criação de tarefa', descricao: 'O campo de descrição ao clicar em "Criar +" agora é um editor rico: negrito, itálico, listas, links e imagens com miniatura clicável.', dica: 'Cole uma imagem direto do clipboard para inserir.', icone: 'edit_note', cor: '#3b82f6' },
  { titulo: 'Meu dia automático pela data de entrega', descricao: 'Tarefas com data de entrega aparecem em "Meu dia" no dia da entrega. Após 24h, se atrasadas, saem automaticamente para inclusão manual.', dica: 'Defina a data de entrega ao criar a tarefa.', icone: 'today', cor: '#10b981' },
  { titulo: 'Colégio visível no Meu dia', descricao: 'O nome do colégio (quando houver) aparece nas tarefas do Meu dia.', dica: 'Vincule o colégio à tarefa para facilitar o filtro.', icone: 'school', cor: '#8b5cf6' },
  { titulo: 'Comentários recentes como aba', descricao: 'A seção "Comentários recentes" virou uma aba dentro de "Para você", ocupando toda a largura, com projeto, colégio e detalhes do comentário.', dica: 'Alterne entre as abas "Tarefas" e "Comentários".', icone: 'forum', cor: '#f59e0b' },
  { titulo: 'Limpeza automática após comentar', descricao: 'Ao postar um comentário, o campo é limpo automaticamente, mesmo com texto longo ou imagens.', dica: 'Não precisa apagar manualmente.', icone: 'cleaning_services', cor: '#ec4899' },
  { titulo: 'Anexos minimizados por padrão', descricao: 'A área de anexos da tarefa vem recolhida por padrão; expande se houver anexos ou ao criar uma nova tarefa.', dica: 'Clique para expandir quando precisar.', icone: 'attach_file', cor: '#6366f1' },
  { titulo: 'Campos CRM cadastráveis', descricao: 'Tipo de interação, canal e resultado do contato agora são pesquisáveis e podem ser criados na hora, compartilhados entre usuários.', dica: 'Digite para buscar ou criar novo.', icone: 'tune', cor: '#14b8a6' },
  { titulo: 'Múltiplos anexos e preview', descricao: 'Selecione vários arquivos de uma vez. Imagens e PDFs abrem em preview em nova aba.', dica: 'Arraste ou selecione vários de uma vez.', icone: 'collections', cor: '#f97316' },
  { titulo: 'Observações CRM em rich text', descricao: 'O campo de observações do atendimento CRM agora é um editor rico com anexos múltiplos.', dica: 'Formate e anexe imagens.', icone: 'description', cor: '#0ea5e9' },
  { titulo: 'Atalhos de teclado globais', descricao: 'Use Alt+N para nova tarefa, Alt+H para Meu dia, Alt+M para Mensagens, Alt+P para Projetos, Alt+C para Calendário, Alt+E para CRM e Alt+K ou / para buscar. Pressione ? para ver todos os atalhos.', dica: 'Combos Alt não conflitam com o navegador.', icone: 'keyboard', cor: '#7c3aed' },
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