import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Usuario, ProjetoMembro } from '../../core/models';
import { UsuarioService } from '../../core/services/usuario.service';

@Component({
  selector: 'app-projeto-membro-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './projeto-membro-dialog.html',
  styleUrl: './projeto-membro-dialog.scss',
})
export class ProjetoMembroDialogComponent implements OnInit {
  usuarios: Usuario[] = [];
  selecionados = new Set<number>();
  busca = '';
  carregando = true;

  constructor(
    private dialogRef: MatDialogRef<ProjetoMembroDialogComponent>,
    private usuarioService: UsuarioService,
    @Inject(MAT_DIALOG_DATA) public data: { projetoId: number; projetoNome: string; membros?: ProjetoMembro[] },
  ) {}

  ngOnInit(): void {
    this.usuarioService.listarAtivos().subscribe({
      next: usuarios => { this.usuarios = usuarios.filter(u => !this.jaEstaNoProjeto(u.id)); this.carregando = false; },
      error: () => this.carregando = false,
    });
  }

  jaEstaNoProjeto(usuarioId: number): boolean {
    return (this.data.membros ?? []).some(m => m.usuarioId === usuarioId);
  }

  get usuariosFiltrados(): Usuario[] {
    const termo = this.busca.trim().toLocaleLowerCase();
    return this.usuarios.filter(u => !termo || u.nome.toLocaleLowerCase().includes(termo) || u.email.toLocaleLowerCase().includes(termo));
  }

  get todosSelecionados(): boolean {
    return this.usuariosFiltrados.length > 0 && this.usuariosFiltrados.every(u => this.selecionados.has(u.id));
  }

  alternarUsuario(usuarioId: number): void {
    if (this.selecionados.has(usuarioId)) this.selecionados.delete(usuarioId);
    else this.selecionados.add(usuarioId);
  }

  alternarTodos(): void {
    if (this.todosSelecionados) this.usuariosFiltrados.forEach(u => this.selecionados.delete(u.id));
    else this.usuariosFiltrados.forEach(u => this.selecionados.add(u.id));
  }

  convidar(): void {
    if (this.selecionados.size) this.dialogRef.close({ usuarioIds: [...this.selecionados] });
  }

  convidarTodos(): void {
    if (this.usuarios.length) this.dialogRef.close({ usuarioIds: this.usuarios.map(u => u.id) });
  }

  fechar(): void { this.dialogRef.close(); }
}
