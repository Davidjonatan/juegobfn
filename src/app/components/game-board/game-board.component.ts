import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface BoardCell {
  row: number;
  col: number;
  value: string;
  position: string;
}

@Component({
  selector: 'app-game-board',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './game-board.component.html',
  styleUrls: ['./game-board.component.scss']
})
export class GameBoardComponent {
  @Input() board: string[][] = [];
  @Input() title: string = 'Tablero';
  @Input() isOpponent: boolean = false;
  @Input() disabled: boolean = false;
  @Output() cellClick = new EventEmitter<{row: number, col: number, position: string}>();

  columns = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  rows = Array(8).fill(0);

  getCellClass(row: number, col: number): string {
    if (this.disabled) return 'disabled';
    
    const cellValue = this.board[row]?.[col];
    if (!cellValue) return '';
    
    return cellValue;
  }

  getCellDisplay(row: number, col: number): string {
    const cellValue = this.board[row]?.[col];
    
    if (this.isOpponent && cellValue === 'ship') {
      return ''; // No mostrar barcos del oponente
    }
    
    switch (cellValue) {
      case 'hit':
        return '💥';
      case 'miss':
        return '💧';
      case 'ship':
        return '🚢';
      default:
        return '';
    }
  }

  getCellTitle(row: number, col: number): string {
    const position = this.getPosition(row, col);
    const cellValue = this.board[row]?.[col];
    
    if (this.disabled) return `${position} - No disponible`;
    
    switch (cellValue) {
      case 'hit':
        return `${position} - Impacto`;
      case 'miss':
        return `${position} - Falló`;
      case 'ship':
        return this.isOpponent ? `${position} - Agua` : `${position} - Barco`;
      default:
        return `${position} - Agua`;
    }
  }

  onCellClick(row: number, col: number): void {
    if (this.disabled) return;
    
    const position = this.getPosition(row, col);
    this.cellClick.emit({ row, col, position });
  }

  private getPosition(row: number, col: number): string {
    const letter = this.columns[col];
    const number = row + 1;
    return `${letter}${number}`;
  }
} 