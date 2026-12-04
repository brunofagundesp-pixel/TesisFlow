import { Injectable, signal, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import * as signalR from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { obterToken } from '../token-storage';

export interface Notificacao {
  id: number;
  titulo: string;
  descricao: string;
  data: Date;
  lida: boolean;
  tipo: 'atendimento' | 'financeiro' | 'diario' | 'sistema' | 'tarefa' | 'mencao' | 'atribuicao' | 'prazo' | 'convite' | 'retorno' | 'comentario';
  link?: string;
  targetUserId?: number;
  tarefaId?: number;
  projetoId?: number;
  projetoNome?: string | null;
  tarefaStatus?: number | null;
}

interface NotificacaoRaw {
  id: number;
  titulo: string;
  descricao: string;
  dataCriacao: string;
  data?: string;
  lida: boolean;
  tipo: string;
  link?: string;
  targetUserId?: number;
  tarefaId?: number;
  projetoId?: number;
  projetoNome?: string | null;
  tarefaStatus?: number | null;
}

export const STATUS_NOTIFICACAO_LABEL: Record<number, string> = {
  1: 'Backlog',
  2: 'A Fazer',
  3: 'Em Andamento',
  4: 'Revisao',
  5: 'Concluido',
  6: 'Cancelado',
};

export type TipoFiltroNotificacao = 'todas' | 'nao-lidas' | 'mencoes' | 'atribuicoes' | 'status' | 'comentarios' | 'prazo';

export type OrdenacaoNotificacao = 'recentes' | 'antigas';

export interface FiltroNotificacao {
  id: TipoFiltroNotificacao;
  rotulo: string;
  /** Tipos de notificacao abrangidos pelo filtro (null = todos). */
  tipos: string[] | null;
  somenteNaoLidas?: boolean;
}

export const FILTROS_NOTIFICACAO: FiltroNotificacao[] = [
  { id: 'todas', rotulo: 'Todas', tipos: null },
  { id: 'nao-lidas', rotulo: 'Não lidas', tipos: null, somenteNaoLidas: true },
  { id: 'mencoes', rotulo: 'Menções', tipos: ['mencao'] },
  { id: 'atribuicoes', rotulo: 'Atribuições', tipos: ['atribuicao'] },
  // "tarefa" e o tipo usado quando outro responsavel move a tarefa de status.
  { id: 'status', rotulo: 'Alterações', tipos: ['tarefa'] },
  { id: 'prazo', rotulo: 'Prazo', tipos: ['prazo'] },
];

function normalizar(n: any): Notificacao {
  return {
    id: n.id ?? n.Id,
    titulo: n.titulo ?? n.Titulo ?? '',
    descricao: n.descricao ?? n.Descricao ?? null,
    data: new Date(n.dataCriacao ?? n.DataCriacao ?? n.data ?? n.Data ?? Date.now()),
    lida: n.lida ?? n.Lida ?? false,
    tipo: (n.tipo ?? n.Tipo) as Notificacao['tipo'],
    link: n.link ?? n.Link,
    targetUserId: n.targetUserId ?? n.TargetUserId,
    tarefaId: n.tarefaId ?? n.TarefaId,
    projetoId: n.projetoId ?? n.ProjetoId,
    projetoNome: n.projetoNome ?? n.ProjetoNome ?? null,
    tarefaStatus: n.tarefaStatus ?? n.TarefaStatus ?? null,
  };
}

@Injectable({ providedIn: 'root' })
export class NotificacaoService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private hubConnection: signalR.HubConnection | null = null;

  private notificationSound = new Audio('/sounds/notification-new.mp3');
  private snapchatSound = new Audio('/sounds/snapchat-notification.mp3');
  private audioDesbloqueado = false;

  private _notificacoes = signal<Notificacao[]>([]);
  private _novaNotificacao = new Subject<Notificacao>();
  readonly novaNotificacao$ = this._novaNotificacao.asObservable();

  readonly notificacoes = this._notificacoes.asReadonly();
  readonly filtroTipo = signal<TipoFiltroNotificacao>('todas');
  readonly filtroStatus = signal<number | null>(null);
  readonly ordenacao = signal<OrdenacaoNotificacao>('recentes');
  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly marcandoTodas = signal(false);

  constructor() {
    this.notificationSound.preload = 'auto';
    this.snapchatSound.preload = 'auto';
    this.snapchatSound.volume = 0.5;
  }

  private get filtroAtual(): FiltroNotificacao {
    return FILTROS_NOTIFICACAO.find(f => f.id === this.filtroTipo()) ?? FILTROS_NOTIFICACAO[0];
  }

  /** Filtros de tipo que possuem dados reais na lista carregada. */
  get filtrosDisponiveis(): FiltroNotificacao[] {
    const lista = this._notificacoes().filter(n => n.tipo !== 'comentario');
    return FILTROS_NOTIFICACAO.filter(f =>
      f.tipos == null || lista.some(n => f.tipos!.includes(n.tipo))
    );
  }

  get notificacoesFiltradas(): Notificacao[] {
    const filtro = this.filtroAtual;
    const status = this.filtroStatus();
    const lista = this._notificacoes().filter(n => n.tipo !== 'comentario' &&
      (filtro.tipos == null || filtro.tipos.includes(n.tipo)) &&
      (!filtro.somenteNaoLidas || !n.lida) &&
      (status == null || n.tarefaStatus === status)
    );

    return [...lista].sort((a, b) =>
      this.ordenacao() === 'antigas'
        ? a.data.getTime() - b.data.getTime()
        : b.data.getTime() - a.data.getTime()
    );
  }

  get statusDisponiveis(): number[] {
    const set = new Set<number>();
    for (const n of this._notificacoes()) {
      if (n.tarefaStatus != null) set.add(n.tarefaStatus);
    }
    return [...set].sort((a, b) => a - b);
  }

  rotuloStatus(status: number): string {
    return STATUS_NOTIFICACAO_LABEL[status] ?? `Status ${status}`;
  }

  get naoLidasCount(): number {
    return this._notificacoes().filter(n => !n.lida && n.tipo !== 'comentario').length;
  }

  temFiltroAtivo(): boolean {
    return this.filtroTipo() !== 'todas' || this.filtroStatus() !== null;
  }

  limparFiltros(): void {
    this.filtroTipo.set('todas');
    this.filtroStatus.set(null);
  }

  alternarOrdenacao(): void {
    this.ordenacao.update(o => (o === 'recentes' ? 'antigas' : 'recentes'));
  }

  inicializar(): void {
    const userId = this.auth.usuario()?.id;
    if (!userId) return;

    this.desbloquearAudio();
    this.carregar();
    this.conectarSignalR(userId);
  }

  carregar(): void {
    const userId = this.auth.usuario()?.id;
    if (!userId) return;

    this.carregando.set(true);
    this.erro.set(false);

    this.http.get<NotificacaoRaw[]>(`/api/Notificacoes/usuario/${userId}`).subscribe({
      next: notifs => {
        this._notificacoes.set(notifs.map(normalizar));
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  private desbloquearAudio(): void {
    if (this.audioDesbloqueado) return;
    this.audioDesbloqueado = true;

    const desbloquear = () => {
      this.notificationSound.volume = 0;
      this.notificationSound.currentTime = 0;
      this.notificationSound.play()
        .then(() => {
          this.notificationSound.pause();
          this.notificationSound.currentTime = 0;
          this.notificationSound.volume = 0.5;
        })
        .catch(() => {});
      this.snapchatSound.volume = 0;
      this.snapchatSound.currentTime = 0;
      this.snapchatSound.play()
        .then(() => {
          this.snapchatSound.pause();
          this.snapchatSound.currentTime = 0;
          this.snapchatSound.volume = 0.5;
        })
        .catch(() => {});
      window.removeEventListener('pointerdown', desbloquear);
      window.removeEventListener('keydown', desbloquear);
      window.removeEventListener('touchstart', desbloquear);
    };

    window.addEventListener('pointerdown', desbloquear);
    window.addEventListener('keydown', desbloquear);
    window.addEventListener('touchstart', desbloquear);
  }

  private tocarSom(): void {
    const audio = this.notificationSound;
    audio.currentTime = 0;
    audio.volume = 0.5;
    const play = audio.play();
    if (play) play.catch(() => {});
  }

  private ultimoSomEm = 0;
  private tocarSnapchat(): void {
    const agora = Date.now();
    if (agora - this.ultimoSomEm < 1200) return;
    this.ultimoSomEm = agora;
    const audio = this.snapchatSound;
    audio.currentTime = 0;
    audio.volume = 0.5;
    const play = audio.play();
    if (play) play.catch(() => {});
  }

  private conectarSignalR(userId: number): void {
    if (this.hubConnection) return;

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(`/hubs/notificacoes?userId=${userId}`, {
        accessTokenFactory: () => obterToken() ?? '',
      })
      .build();

    this.hubConnection.on('ReceberNotificacao', (notificacao: NotificacaoRaw) => {
      const normalizada = normalizar(notificacao);
      console.log('[SignalR] ReceberNotificacao', normalizada);
      this._notificacoes.update(lista => [
        normalizada,
        ...lista,
      ]);
      this._novaNotificacao.next(normalizada);
      if (normalizada.tipo === 'comentario' || normalizada.tipo === 'mencao') {
        this.tocarSnapchat();
      } else {
        this.tocarSom();
      }
    });

    this.hubConnection.start().catch(err => console.warn('SignalR erro:', err));
  }

  criar(notificacao: Omit<Notificacao, 'id'>): void {
    this.http.post<Notificacao>('/api/Notificacoes', notificacao).subscribe();
  }

  alternarLida(id: number): void {
    const atual = this._notificacoes().find(n => n.id === id);
    if (!atual) return;

    const novoStatus = !atual.lida;
    const rota = novoStatus ? 'lida' : 'nao-lida';

    this.http.put(`/api/Notificacoes/${id}/${rota}`, {}).subscribe({
      next: () => {
        this._notificacoes.update(lista =>
          lista.map(n => n.id === id ? { ...n, lida: novoStatus } : n)
        );
      },
    });
  }

  marcarTodasLidas(): void {
    const userId = this.auth.usuario()?.id;
    if (!userId || this.marcandoTodas()) return;

    this.marcandoTodas.set(true);
    this.http.put(`/api/Notificacoes/usuario/${userId}/lidas`, {}).subscribe({
      next: () => {
        this._notificacoes.update(lista => lista.map(n => ({ ...n, lida: true })));
        this.marcandoTodas.set(false);
      },
      error: () => this.marcandoTodas.set(false),
    });
  }

  marcarTarefaLida(tarefaId: number): void {
    const userId = this.auth.usuario()?.id;
    if (!userId) return;

    this.http.put(`/api/Notificacoes/tarefa/${tarefaId}/lida?usuarioId=${userId}`, {}).subscribe(() => {
      this._notificacoes.update(lista => lista.map(n =>
        n.tarefaId === tarefaId ? { ...n, lida: true } : n
      ));
    });
  }
}
