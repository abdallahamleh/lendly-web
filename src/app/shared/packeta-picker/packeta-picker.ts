import { Component, input, model, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MOCK_ZBOXES } from '../../core/constants/mock-zboxes';
import type { PacketaPickupPoint } from '../../core/interfaces/packeta.interface';

@Component({
  selector: 'app-packeta-picker',
  imports: [MatFormFieldModule, MatSelectModule],
  templateUrl: './packeta-picker.html',
  styleUrl: './packeta-picker.scss',
})
export class PacketaPicker {
  label = input('Choose a Z-BOX');
  selectedPointId = model<string | null>(null);
  pointSelected = output<PacketaPickupPoint>();

  protected readonly zboxes = MOCK_ZBOXES;

  protected onSelectionChange(id: string): void {
    const point = this.zboxes.find((zbox) => zbox.id === id);
    if (!point) return;
    this.selectedPointId.set(point.id);
    this.pointSelected.emit(point);
  }
}
