import { Injectable, signal, inject, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { ComentarioService } from '../../features/tarefas/comentario.service';
import { NotificacaoService } from './notificacao.service';

@Injectable({ providedIn: 'root' })
export class ParaVoceComentariosService implements OnDestroy {
  private _novos = signal(0);
  readonly novos = this._novos.asReadonly();
  private inicializado = false;
  private notificacaoService = inject(NotificacaoService);
  private ultimoNotifId = 0;
  private sub?: Subscription;

  constructor(private comentarioService: ComentarioService) {
    this.sub = this.notificacaoService.novaNotificacao$.subscribe(n => {
      console.log('[ParaVoce] novaNotificacao', n.tipo, n.id);
      if (n.tipo === 'comentario' || n.tipo === 'mencao') {
        this.recarregar();
      }
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  atualizar(naoVisualizados: number): void {
    const anterior = this._novos();
    if (this.inicializado && naoVisualizados > anterior) {
      try {
        const audio = new Audio('/sounds/snapchat-notification.mp3');
        audio.volume = 0.5;
        audio.play().catch(() => {});
      } catch {}
    }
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