import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService, User } from '../../services/auth.service';
import { GameService, GameState, MoveResult } from '../../services/game.service';
import { Subscription } from 'rxjs';
import { GameBoardComponent } from '../game-board/game-board.component';

@Component({
  selector: 'app-game',
  standalone: true,
  imports: [CommonModule, FormsModule, GameBoardComponent],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.scss']
})
export class GameComponent implements OnInit, OnDestroy, AfterViewChecked {
  gameId: number = 0;
  currentUser: User | null = null;
  gameState: GameState | null = null;
  gameMoves: any[] = [];
  lastMoveResult: { hit: boolean; shipDestroyed: boolean } | null = null;
  loading = true;
  isMyTurn = false;
  isWinner = false;
  showHistoryModal = false;

  // Getters para los tableros
  get myBoard(): string[][] {
    if (!this.gameState) return [];
    return this.gameState.currentPlayer?.board || [];
  }
  get opponentBoard(): string[][] {
    if (!this.gameState) return [];
    return this.gameState.opponent?.board || [];
  }

  private subscriptions: Subscription[] = [];
  private pollingSubscription: Subscription | null = null;
  @ViewChild('dashboardBtn') dashboardBtn!: ElementRef<HTMLButtonElement>;
  private shouldFocusDashboardBtn = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private gameService: GameService
  ) {}

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    if (!this.currentUser) {
      this.router.navigate(['/auth']);
      return;
    }

    this.gameId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.gameId) {
      this.router.navigate(['/dashboard']);
      return;
    }

    this.loadGameState();
    this.loadGameMoves();
    this.setupPolling();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    if (this.pollingSubscription) {
      this.pollingSubscription.unsubscribe();
    }
  }

  ngAfterViewChecked(): void {
    if (this.shouldFocusDashboardBtn && this.dashboardBtn) {
      this.dashboardBtn.nativeElement.focus();
      this.shouldFocusDashboardBtn = false;
    }
  }

  loadGameState(retries: number = 5): void {
    this.loading = true;
    this.gameService.getGameState(this.gameId, this.currentUser!.id).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.gameState = response.gameState;
          this.isMyTurn = this.gameState.currentPlayer.isCurrentTurn;
          this.checkGameEnd();
        } else {
          // Si no es success, reintentar
          if (retries > 0) {
            setTimeout(() => this.loadGameState(retries - 1), 400);
          } else {
            alert('No se pudo cargar el estado del juego. Intenta recargar la página.');
            this.router.navigate(['/dashboard']);
          }
        }
      },
      error: (error) => {
        this.loading = false;
        // Si el error es porque el usuario aún no está registrado como jugador, reintentar
        if (retries > 0) {
          setTimeout(() => this.loadGameState(retries - 1), 400);
        } else {
          alert('No se pudo cargar el estado del juego. Intenta recargar la página.');
          this.router.navigate(['/dashboard']);
        }
      }
    });
  }

  loadGameMoves(): void {
    this.gameService.getGameMoves(this.gameId).subscribe({
      next: (response) => {
        if (response.success) {
          this.gameMoves = response.moves;
        }
      },
      error: (error) => {
        console.error('Error loading game moves:', error);
      }
    });
  }

  onOpponentCellClick(event: any): void {
    // Validar que el evento tenga la forma esperada
    if (!event || typeof event !== 'object' || event.row === undefined || event.col === undefined || !event.position) return;
    if (!this.isMyTurn || !this.currentUser) return;

    this.gameService.makeMove(this.gameId, this.currentUser.id, event.position).subscribe({
      next: (response) => {
        if (response.success) {
          this.lastMoveResult = {
            hit: response.result.hit,
            shipDestroyed: response.result.shipDestroyed
          };

          // Recargar estado del juego
          setTimeout(() => {
            this.loadGameState();
            this.loadGameMoves();
          }, 1000);

          // Limpiar resultado después de 3 segundos
          setTimeout(() => {
            this.lastMoveResult = null;
          }, 3000);
        }
      },
      error: (error) => {
        console.error('Error making move:', error);
      }
    });
  }

  setupPolling(): void {
    // Polling cada 2 segundos para actualizar el estado del juego
    this.pollingSubscription = this.gameService.pollGameState(
      this.gameId, 
      this.currentUser!.id, 
      2000
    ).subscribe({
      next: (response) => {
        if (response.success) {
          const previousTurn = this.isMyTurn;
          this.gameState = response.gameState;
          this.isMyTurn = this.gameState.currentPlayer.isCurrentTurn;
          
          // Si cambió el turno, recargar movimientos
          if (previousTurn !== this.isMyTurn) {
            this.loadGameMoves();
          }
          
          this.checkGameEnd();
        }
      },
      error: (error) => {
        console.error('Error in polling:', error);
      }
    });
  }

  checkGameEnd(): void {
    if (this.gameState?.game.status === 'finished') {
      this.isWinner = this.gameState.game.winnerId === this.currentUser?.id;
      // Detener polling cuando el juego termina
      if (this.pollingSubscription) {
        this.pollingSubscription.unsubscribe();
        this.pollingSubscription = null;
      }
      this.shouldFocusDashboardBtn = true;
    }
  }

  showGameHistory(): void {
    this.loadGameMoves();
    this.showHistoryModal = true;
  }

  closeHistoryModal(): void {
    this.showHistoryModal = false;
  }

  backToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  abandonarPartida(): void {
    if (!this.currentUser) return;
    
    const isWaiting = this.gameState?.waiting;
    const confirmMessage = isWaiting 
      ? '¿Estás seguro de que quieres cancelar este juego?' 
      : '¿Seguro que quieres abandonar la partida? Esto contará como derrota y tu rival será notificado.';
    
    if (!confirm(confirmMessage)) return;
    
    this.gameService.surrenderGame(this.gameId, this.currentUser.id).subscribe({
      next: (response) => {
        if (response.success) {
          // Mostrar mensaje apropiado según el tipo de acción
          if (response.result?.gameCanceled) {
            alert('Juego cancelado exitosamente');
          } else if (response.result?.leftGame) {
            alert('Has salido del juego');
          } else {
            alert('Te has rendido. El juego ha terminado.');
          }
          
          this.router.navigate(['/dashboard']);
        } else {
          alert('Error: ' + (response.message || 'No se pudo abandonar el juego'));
        }
      },
      error: (error) => {
        console.error('Error al rendirse:', error);
        
        // Mostrar mensaje de error más específico
        if (error.error?.message) {
          alert('Error: ' + error.error.message);
        } else {
          alert('Error al abandonar el juego. Por favor intenta nuevamente.');
        }
      }
    });
  }

  getGameStatusText(): string {
    if (!this.gameState) return 'Cargando...';
    
    if (this.gameState.waiting) return 'Esperando jugadores';
    
    switch (this.gameState.game.status) {
      case 'waiting': return 'Esperando jugadores';
      case 'active': return 'En progreso';
      case 'finished': return 'Terminado';
      default: return this.gameState.game.status;
    }
  }

  getOpponentName(): string {
    if (!this.gameState) return '...';
    if (this.gameState.waiting || !this.gameState.opponent) return 'Esperando...';
    return this.gameState.opponent.username;
  }

  getTurnMessage(): string {
    if (!this.gameState) return 'Cargando...';
    
    if (this.gameState.waiting) return 'Esperando jugadores...';
    
    if (this.gameState.game.status === 'finished') {
      return this.isWinner ? '¡Juego terminado! ¡Has ganado!' : '¡Juego terminado! Has perdido.';
    }
    
    return this.isMyTurn ? '🎯 Es tu turno - Haz clic en el tablero del oponente' : '⏳ Esperando turno del oponente';
  }

  getVictoryMessage(): string {
    if (!this.gameState) return '';
    // Buscar si el último movimiento fue una rendición
    const surrenderMove = this.gameMoves.find(m => m.position === 'SUR' && m.player !== this.currentUser?.username);
    if (surrenderMove) {
      return '¡El rival abandonó la partida!';
    }
    return '¡Felicidades! Has ganado la partida.';
  }
}