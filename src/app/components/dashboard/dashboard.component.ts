import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, User } from '../../services/auth.service';
import { GameService, Game, GameStats } from '../../services/game.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})

export class DashboardComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  activeSection: 'games' | 'create' | 'active' = 'games';
  games: Game[] = [];
  activeGames: Game[] = [];
  stats: GameStats | null = null;
  loading = false;
  creating = false;
  newGameName = '';
  gameDetailsTitle = '';
  gameDetailsList: any[] = [];
  selectedGame: any = null;
  gameBoardState: any = null;
  opponentBoardState: any = null;
  gameMoves: any[] = [];
  showStatsModal = false;
  showGameDetailsModal = false;
  showBoardModal = false;

  private readonly subscriptions: Subscription[] = [];
  private waitingGamePolling: Subscription | null = null;

  constructor(
    private readonly authService: AuthService,
    private readonly gameService: GameService,
    private readonly router: Router
  ) {}

  setActiveSection(section: 'games' | 'create' | 'active'): void {
    this.activeSection = section;
    if (section === 'games') {
      this.loadGames();
    } else if (section === 'active') {
      this.loadActiveGames();
    }
  }

  loadGames(): void {
    this.loading = true;
    this.gameService.getGames().subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.games = response.games;
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('Error loading games:', error);
      }
    });
  }

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    if (!this.currentUser) {
      this.router.navigate(['/auth']);
      return;
    }
    this.loadGames();
    this.loadActiveGames();
    this.loadStats();
    this.setupPolling?.();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    if (this.waitingGamePolling) this.waitingGamePolling.unsubscribe();
  }

  loadActiveGames(): void {
    if (!this.currentUser) return;
    
    this.loading = true;
    this.gameService.getActiveGames(this.currentUser.id).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.activeGames = response.activeGames;
          console.log('Active games loaded:', this.activeGames);
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('Error loading active games:', error);
      }
    });
  }

  loadStats(): void {
    console.log('loadStats() called, currentUser:', this.currentUser);
    if (!this.currentUser) return;
    
    console.log('Calling getUserStats for userId:', this.currentUser.id);
    this.gameService.getUserStats(this.currentUser.id).subscribe({
      next: (response) => {
        console.log('Stats response:', response);
        if (response.success) {
          this.stats = response.stats;
          console.log('Stats loaded:', this.stats);
        }
      },
      error: (error) => {
        console.error('Error loading stats:', error);
      }
    });
  }

  createGame(): void {
    if (!this.currentUser || !this.newGameName.trim()) return;
    
    this.creating = true;
    this.gameService.createGame(this.newGameName, this.currentUser.id).subscribe({
      next: (response) => {
        this.creating = false;
        if (response.success) {
          this.newGameName = '';
          // Si el backend indica que debe redirigir (creador se unió automáticamente)
          if (response.shouldRedirect && response.game) {
            this.router.navigate(['/game', response.game.id]);
          } else {
            // Fallback: volver a la lista de juegos
            this.setActiveSection('games');
            this.loadGames();
          }
        } else {
          alert('Error al crear el juego: ' + response.message);
        }
      },
      error: (error) => {
        this.creating = false;
        console.error('Error creating game:', error);
        // Mostrar el mensaje de error específico si está disponible
        if (error.error?.message) {
          alert('Error: ' + error.error.message);
        } else {
          alert('Error al crear el juego');
        }
      }
    });
  }

  joinGame(gameId: number): void {
    if (!this.currentUser) return;
    this.gameService.joinGame(gameId, this.currentUser.id).subscribe({
      next: (response) => {
        if (response.success) {
          // Si el juego ya está activo, navegar de inmediato
          if (response.shouldRedirect || response.gamePlayer?.isCurrentTurn !== undefined) {
            this.router.navigate(['/game', gameId]);
          } else {
            // Si el juego está en espera, iniciar polling para detectar cuando se active
            this.startWaitingGamePolling(gameId);
          }
        }
      },
      error: (error) => {
        console.error('Error joining game:', error);
        let msg = 'No se pudo unir a la partida.';
        if (error.error?.message) {
          msg = error.error.message;
        } else if (error.status === 400) {
          msg = 'No se pudo unir: petición inválida o la partida no permite más jugadores.';
        }
        alert(msg);
      }
    });
  }

  private startWaitingGamePolling(gameId: number): void {
    if (this.waitingGamePolling) this.waitingGamePolling.unsubscribe();
    this.waitingGamePolling = this.gameService.pollGameState(gameId, this.currentUser!.id, 2000).subscribe({
      next: (response) => {
        if (response.success && response.gameState.game.status === 'active') {
          this.waitingGamePolling?.unsubscribe();
          this.router.navigate(['/game', gameId]);
        }
      },
      error: (error) => {
        console.error('Error polling waiting game:', error);
      }
    });
  }

  continueGame(gameId: number): void {
    this.router.navigate(['/game', gameId]);
  }

  abandonGame(gameId: number): void {
    if (!this.currentUser) return;
    
    if (confirm('¿Estás seguro de que quieres abandonar este juego? Esta acción no se puede deshacer.')) {
      this.gameService.surrenderGame(gameId, this.currentUser.id).subscribe({
        next: (response) => {
          if (response.success) {
            // Recargar la lista de juegos activos
            this.loadActiveGames();
            alert('Has abandonado el juego exitosamente');
          } else {
            alert('Error al abandonar el juego: ' + response.message);
          }
        },
        error: (error) => {
          console.error('Error abandoning game:', error);
          alert('Error al abandonar el juego');
        }
      });
    }
  }

  cancelGame(gameId: number): void {
    if (!this.currentUser) return;
    
    if (confirm('¿Estás seguro de que quieres cancelar este juego? Se eliminará permanentemente.')) {
      this.gameService.cancelGame(gameId, this.currentUser.id).subscribe({
        next: (response) => {
          if (response.success) {
            // Recargar la lista de juegos disponibles
            this.loadGames();
            alert('Juego cancelado exitosamente');
          } else {
            alert('Error al cancelar el juego: ' + response.message);
          }
        },
        error: (error) => {
          console.error('Error canceling game:', error);
          alert('Error al cancelar el juego');
        }
      });
    }
  }

  // Verificar si el usuario es el creador del juego
  isGameCreator(game: Game): boolean {
    return this.currentUser?.id === game.creatorId;
  }

  // Verificar si el usuario ya está en el juego
  isUserInGame(game: Game): boolean {
    return game.players?.some(p => p.id === this.currentUser?.id) || false;
  }

  // Verificar si el usuario puede unirse al juego
  canUserJoinGame(game: Game): boolean {
    return game.playerCount < 2 && !this.isUserInGame(game);
  }

  // Verificar si el usuario puede unirse a un juego lleno (2/2) para continuar
  canJoinFullGame(game: Game): boolean {
    return game.playerCount >= 2 && this.isUserInGame(game);
  }

  refreshGames(): void {
    this.loadGames();
  }

  showStats(): void {
    this.loadStats();
    this.showStatsModal = true;
    // Crear gráfica después de que el modal se abra
    setTimeout(() => this.createStatsChart(), 100);
  }

  closeStatsModal(): void {
    this.showStatsModal = false;
  }

  getWinRate(): number {
    if (!this.stats || this.stats.totalGames === 0) return 0;
    return Math.round((this.stats.wonGames / this.stats.totalGames) * 100);
  }

  createStatsChart(): void {
    if (!this.stats) return;

    const ctx = document.getElementById('statsChart') as HTMLCanvasElement;
    if (!ctx) return;

    // Limpiar canvas anterior
    const existingChart = (window as any).statsChart;
    if (existingChart && typeof existingChart.destroy === 'function') {
      existingChart.destroy();
    }

    // Usar Chart global (por CDN) o importado
    const ChartClass = (window as any).Chart;
    (window as any).statsChart = new ChartClass(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Ganados', 'Perdidos'],
        datasets: [{
          data: [this.stats.wonGames, this.stats.lostGames],
          backgroundColor: ['#28a745', '#dc3545'],
          borderWidth: 2,
          borderColor: '#fff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom'
          }
        }
      }
    });
  }

  showWonGamesDetails(): void {
    this.gameDetailsTitle = '🏆 Juegos Ganados';
    this.gameDetailsList = this.stats?.wonGamesList || [];
    this.openGameDetailsModal();
  }

  showLostGamesDetails(): void {
    this.gameDetailsTitle = '😔 Juegos Perdidos';
    this.gameDetailsList = this.stats?.lostGamesList || [];
    this.openGameDetailsModal();
  }

  openGameDetailsModal(): void {
    this.showGameDetailsModal = true;
  }

  closeGameDetailsModal(): void {
    this.showGameDetailsModal = false;
  }

  viewGameBoard(gameId: number): void {
    this.gameService.getGameDetails(gameId).subscribe({
      next: (response) => {
        if (response.success) {
          this.selectedGame = response.game;
          // Estructura esperada: finalBoardState: { player1Board, player2Board, player1Username, player2Username }
          const finalBoardState = response.game.finalBoardState;
          if (finalBoardState && typeof finalBoardState === 'object') {
            // Determinar cuál es el tablero del usuario actual y cuál el del oponente
            const user = this.currentUser?.username;
            if (user && finalBoardState.player1Username && finalBoardState.player2Username) {
              if (user === finalBoardState.player1Username) {
                this.gameBoardState = this.parseBoardArray(finalBoardState.player1Board);
                this.opponentBoardState = this.parseBoardArray(finalBoardState.player2Board);
                this.playerBoardUsername = finalBoardState.player1Username;
                this.opponentBoardUsername = finalBoardState.player2Username;
              } else {
                this.gameBoardState = this.parseBoardArray(finalBoardState.player2Board);
                this.opponentBoardState = this.parseBoardArray(finalBoardState.player1Board);
                this.playerBoardUsername = finalBoardState.player2Username;
                this.opponentBoardUsername = finalBoardState.player1Username;
              }
            } else {
              // fallback: mostrar ambos tableros sin distinguir
              this.gameBoardState = this.parseBoardArray(finalBoardState.player1Board);
              this.opponentBoardState = this.parseBoardArray(finalBoardState.player2Board);
              this.playerBoardUsername = 'Jugador 1';
              this.opponentBoardUsername = 'Jugador 2';
            }
          } else {
            this.gameBoardState = [];
            this.opponentBoardState = [];
            this.playerBoardUsername = '';
            this.opponentBoardUsername = '';
          }
          this.gameMoves = response.game.moves || [];
          this.openBoardModal();
        }
      },
      error: (error) => {
        console.error('Error loading game details:', error);
      }
    });
  }
  playerBoardUsername: string = '';
  opponentBoardUsername: string = '';

  /**
   * Convierte cualquier formato de tablero a array de arrays de string (8x8)
   */
  parseBoardArray(board: any): string[][] {
    if (!board) return [];
    if (typeof board === 'string') return [];
    if (Array.isArray(board)) {
      if (board.every(row => Array.isArray(row))) {
        return board;
      } else if (board.length === 64) {
        const matrix = [];
        for (let i = 0; i < 8; i++) {
          matrix.push(board.slice(i * 8, (i + 1) * 8));
        }
        return matrix;
      }
      return [];
    }
    if (typeof board === 'object') {
      const arr = Object.values(board);
      if (arr.every(row => Array.isArray(row))) {
        return arr as string[][];
      }
    }
    return [];
  }

  loadGameMoves(gameId: number): void {
    this.gameService.getGameMoves(gameId).subscribe({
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

  openBoardModal(): void {
    this.showBoardModal = true;
  }

  closeBoardModal(): void {
    this.showBoardModal = false;
  }

  getCellDisplay(cell: string): string {
    switch (cell) {
      case 'hit': return '🎯';
      case 'miss': return '💧';
      case 'ship': return '🚢';
      case 'water': return '';
      default: return '';
    }
  }

  logout(): void {
    this.authService.logoutSync();
  }

  getStatusText(status: string): string {
    switch (status) {
      case 'waiting': return 'Esperando jugadores';
      case 'active': return 'En progreso';
      case 'finished': return 'Terminado';
      default: return status;
    }
  }

  private setupPolling(): void {
    // Polling para actualizar la lista de juegos cada 5 segundos
    const gamesPolling = this.gameService.pollNewGames(5000).subscribe({
      next: (response) => {
        if (response.success && this.activeSection === 'games') {
          this.games = response.games;
        }
      }
    });
    
    this.subscriptions.push(gamesPolling);
  }
}