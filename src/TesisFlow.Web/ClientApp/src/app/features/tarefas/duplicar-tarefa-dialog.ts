import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-duplicar-tarefa-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Duplicar tarefa</h2>
    <mat-dialog-content>
      <p class="duplicar-hint">
        A nova tarefa mantém prioridade, escola, responsáveis, tipo, projeto, status e data de entrega.
        Descrição e comentários não são copiados.
      </p>
      <mat-form-field appearance="outline" class="duplicar-campo">
        <mat-label>Título da nova tarefa</mat-label>
        <input matInput [(ngModel)]="titulo" (keydown.enter)="confirmar()" maxlength="200" autofocus>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button color="primary" type="button" [disabled]="!titulo.trim()" (click)="confirmar()">Duplicar</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .duplicar-hint { margin: 0 0 1rem; color: var(--tf-text-secondary); font-size: 0.85rem; line-height: 1.4; }
    .duplicar-campo { width: 100%; }
  `],
})
export class DuplicarTarefaDialogComponent {
  titulo: string;

  constructor(
    private dialogRef: MatDialogRef<DuplicarTarefaDialogComponent, string | null>,
    @Inject(MAT_DIALOG_DATA) data: { titulo: string },
  ) {
    this.titulo = data.titulo;
  }

  confirmar(): void {
    const titulo = this.titulo.trim();
    if (!titulo) return;
    this.dialogRef.close(titulo);
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }
}
