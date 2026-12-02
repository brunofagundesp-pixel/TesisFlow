import { Component } from '@angular/core';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

interface Atalho { teclas: string; descricao: string; }

@Component({
  selector: 'app-atalhos-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>Atalhos de teclado</h2>
    <mat-dialog-content>
      <p class="atalhos-hint">Atalhos com Alt não conflitam com o navegador. Atalhos de uma tecla (/, ?) funcionam quando você não está digitando em um campo.</p>
      <div class="atalhos-list">
        @for (a of atalhos; track a.teclas) {
          <div class="atalho-row">
            <kbd class="atalho-teclas">{{ a.teclas }}</kbd>
            <span class="atalho-desc">{{ a.descricao }}</span>
          </div>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button (click)="fechar()">Fechar</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .atalhos-hint { font-size: 0.85rem; color: var(--tf-text-secondary, #666); margin-bottom: 1rem; }
    .atalhos-list { display: flex; flex-direction: column; gap: 0.5rem; }
    .atalho-row { display: flex; align-items: center; gap: 1rem; }
    .atalho-teclas { font-family: monospace; background: rgba(0,0,0,0.06); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.85rem; min-width: 3.5rem; text-align: center; }
    .atalho-desc { font-size: 0.9rem; }
    kbd { font-family: monospace; }
  `],
})
export class AtalhosDialogComponent {
  atalhos: Atalho[] = [
    { teclas: '?', descricao: 'Abrir esta lista de atalhos' },
    { teclas: 'Alt + N', descricao: 'Criar nova tarefa' },
    { teclas: '/', descricao: 'Focar na busca' },
    { teclas: 'Alt + K', descricao: 'Focar na busca' },
    { teclas: 'Alt + H', descricao: 'Ir para Para você (dashboard)' },
    { teclas: 'Alt + M', descricao: 'Ir para Meu dia' },
    { teclas: 'Alt + P', descricao: 'Ir para Projetos' },
    { teclas: 'Alt + C', descricao: 'Ir para CRM' },
    { teclas: 'Alt + E', descricao: 'Ir para Escolas (clientes)' },
    { teclas: 'Esc', descricao: 'Fechar dropdowns/painéis abertos' },
  ];

  constructor(private dialogRef: MatDialogRef<AtalhosDialogComponent>) {}

  fechar() { this.dialogRef.close(); }
}
