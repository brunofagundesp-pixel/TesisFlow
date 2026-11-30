import { Injectable, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { Usuario, UsuarioLogin } from '../models';
import { USUARIO_STORAGE_KEY, definirToken, removerToken } from '../token-storage';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _usuario = signal<Usuario | null>(this.carregarDaStorage());
  readonly usuario = computed(() => this._usuario());
  readonly logado = computed(() => !!this._usuario());
  readonly isMaster = computed(() => this._usuario()?.isAdmin === true);

  constructor(private api: ApiService, private router: Router) {
    const usuarioSalvo = this._usuario();
    if (usuarioSalvo?.id) {
      this.api.get<Usuario>(`Usuarios/${usuarioSalvo.id}`).subscribe({
        next: usuarioAtualizado => this.atualizarUsuario(usuarioAtualizado),
        // Mantém a sessão local se a API estiver temporariamente indisponível.
        error: () => undefined,
      });
    }
  }

  login(dto: UsuarioLogin): Observable<{ token: string; usuario: Usuario }> {
    return this.api.post<{ token: string; usuario: Usuario }>('Auth/login', dto).pipe(
      tap(res => {
        this.salvarSessao(res.usuario);
        definirToken(res.token);
        this._usuario.set(res.usuario);
      })
    );
  }

  atualizarUsuario(usuario: Usuario): void {
    this._usuario.set(usuario);
    this.salvarSessao(usuario);
  }

  logout(): void {
    removerToken();
    localStorage.removeItem(USUARIO_STORAGE_KEY);
    this._usuario.set(null);
    this.router.navigate(['/login']);
  }

  private salvarSessao(usuario: Usuario): void {
    localStorage.setItem(USUARIO_STORAGE_KEY, JSON.stringify(usuario));
  }

  private carregarDaStorage(): Usuario | null {
    const data = localStorage.getItem(USUARIO_STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  }
}
