import { Injectable, signal, effect, inject } from '@angular/core';
import { ComentarioService } from '../../features/tarefas/comentario.service';
import { NotificacaoService } from './notificacao.service';

@Injectable({ providedIn: 'root' })
export class ParaVoceComentariosService {
  private _novos = signal(0);
  readonly novos = this._novos.asReadonly();
  private inicializado = false;
  private notificacaoService = inject(NotificacaoService);
  private ultimoNotifId = 0;

  constructor(private comentarioService: ComentarioService) {
    effect(() => {
      const lista = this.notificacaoService.notificacoes();
      const relevantes = lista.filter(n => n.tipo === 'comentario' || n.tipo === 'mencao');
      const maisRecente = relevantes.length ? Math.max(...relevantes.map(n => n.id)) : 0;
      if (this.inicializado && maisRecente > this.ultimoNotifId) {
        this.recarregar();
      }
      this.ultimoNotifId = Math.max(this.ultimoNotifId, maisRecente);
    });
  }

  atualizar(naoVisualizados: number): void {
    this._novos.set(naoVisualizados);
    if (!this.inicializado) this.inicializado = true;
  }

  recarregar(): void {
    this.comentarioService.caixaDeEntrada({ take: 1 }).subscribe({
      next: r => this.atualizar(r.contagens?.naoVisualizados ?? 0),
      error: () => {},
    });
  }

}
