import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart } from 'chart.js';
import { GameStats } from '../../services/game.service';

@Component({
  selector: 'app-stats-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
  <div class="modal-header bg-info border-bottom-0 text-white" style="background: linear-gradient(135deg, #00c6fb 0%, #005bea 100%) !important;">
      <h5 class="modal-title">📊 Estadísticas Detalladas</h5>
      <button type="button" class="btn-close" aria-label="Close" (click)="close()"></button>
    </div>
    <div class="modal-body">
      <div *ngIf="stats">
        <!-- Gráfica de estadísticas -->
        <div class="mb-4">
          <h6 class="fw-semibold mb-3">Resumen de Partidas</h6>
          <canvas id="statsChart" width="400" height="200"></canvas>
        </div>

        <!-- Lista de partidas -->
        <div class="row mb-4">
          <div class="col-lg-6 mb-3 mb-lg-0">
            <h6 class="fw-semibold mb-3">🏆 Juegos Ganados ({{ stats.wonGames }})</h6>
            <div>
              <div *ngFor="let game of stats.wonGamesList" class="card mb-2">
                <div class="card-body d-flex justify-content-between align-items-center">
                  <div>
                    <strong>{{ game.name }}</strong><br>
                    <small class="text-muted">vs {{ game.opponent }}</small>
                  </div>
                  <button class="btn btn-primary btn-sm" (click)="viewGameDetails(game.id)">👁️ Ver</button>
                </div>
                <div class="card-footer text-end small text-muted">{{ game.createdAt | date:'short' }}</div>
              </div>
              <div *ngIf="stats.wonGamesList.length === 0" class="text-center text-muted py-2">
                <p>No hay partidas ganadas</p>
              </div>
            </div>
          </div>
          <div class="col-lg-6">
            <h6 class="fw-semibold mb-3">😔 Juegos Perdidos ({{ stats.lostGames }})</h6>
            <div>
              <div *ngFor="let game of stats.lostGamesList" class="card mb-2">
                <div class="card-body d-flex justify-content-between align-items-center">
                  <div>
                    <strong>{{ game.name }}</strong><br>
                    <small class="text-muted">vs {{ game.opponent }}</small>
                  </div>
                  <button class="btn btn-primary btn-sm" (click)="viewGameDetails(game.id)">👁️ Ver</button>
                </div>
                <div class="card-footer text-end small text-muted">{{ game.createdAt | date:'short' }}</div>
              </div>
              <div *ngIf="stats.lostGamesList.length === 0" class="text-center text-muted py-2">
                <p>No hay partidas perdidas</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Estadísticas adicionales -->
        <div class="card mb-3" style="background: linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 100%) !important;">
          <div class="card-body">
            <h6 class="fw-semibold mb-3 text-info">📈 Estadísticas Generales</h6>
            <div class="row text-center">
              <div class="col-4">
                <h4 class="text-info">{{ stats.totalGames }}</h4>
                <small class="text-muted">Total Partidas</small>
              </div>
              <div class="col-4">
                <h4 class="text-info">{{ getWinRate() }}%</h4>
                <small class="text-muted">Porcentaje Victoria</small>
              </div>
              <div class="col-4">
                <h4 class="text-info">{{ stats.wonGames + stats.lostGames }}</h4>
                <small class="text-muted">Partidas Jugadas</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./stats-modal.component.scss']
})
export class StatsModalComponent {
  @Input() stats: GameStats | null = null;
  @Input() onViewGameDetails: (gameId: number) => void = () => {};
  @Output() closeModal = new EventEmitter<void>();

  constructor() {}

  ngOnInit(): void {
    if (this.stats) {
      this.createChart();
    }
  }

  close(): void {
    this.closeModal.emit();
  }

  viewGameDetails(gameId: number): void {
    this.onViewGameDetails(gameId);
  }

  getWinRate(): number {
    if (!this.stats || this.stats.totalGames === 0) return 0;
    return Math.round((this.stats.wonGames / this.stats.totalGames) * 100);
  }

  private createChart(): void {
    if (!this.stats) return;

    const ctx = document.getElementById('statsChart') as HTMLCanvasElement;
    if (!ctx) return;

    new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Ganados', 'Perdidos'],
        datasets: [{
          data: [this.stats.wonGames, this.stats.lostGames],
          backgroundColor: [
            '#28a745',
            '#dc3545'
          ],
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
} 