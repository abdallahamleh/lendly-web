import { TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { PacketaPicker } from './packeta-picker';
import { MOCK_ZBOXES } from '../../core/constants/mock-zboxes';

describe('PacketaPicker', () => {
  async function setup(label?: string, selectedPointId?: string) {
    await TestBed.configureTestingModule({ imports: [PacketaPicker] }).compileComponents();

    const fixture = TestBed.createComponent(PacketaPicker);
    if (label !== undefined) fixture.componentRef.setInput('label', label);
    if (selectedPointId !== undefined)
      fixture.componentRef.setInput('selectedPointId', selectedPointId);
    fixture.detectChanges();

    const loader = TestbedHarnessEnvironment.loader(fixture);
    const select = await loader.getHarness(MatSelectHarness);
    return { fixture, component: fixture.componentInstance, select };
  }

  it('shows the given label on the select', async () => {
    const { fixture } = await setup('Change pickup point');
    expect(fixture.nativeElement.querySelector('mat-label').textContent).toContain(
      'Change pickup point',
    );
  });

  it('defaults to "Choose a Z-BOX" when no label is provided', async () => {
    const { fixture } = await setup();
    expect(fixture.nativeElement.querySelector('mat-label').textContent).toContain(
      'Choose a Z-BOX',
    );
  });

  it('lists the 6 mock Z-BOXes and emits pointSelected with the chosen one', async () => {
    const { component, select } = await setup();
    const emitSpy = vi.fn();
    component.pointSelected.subscribe(emitSpy);

    await select.open();
    const options = await select.getOptions();
    expect(options).toHaveLength(6);
    expect(await options[2].getText()).toBe(MOCK_ZBOXES[2].name);

    await options[2].click();

    expect(emitSpy).toHaveBeenCalledWith(MOCK_ZBOXES[2]);
    expect(component.selectedPointId()).toBe('900003');
  });

  it('shows the selectedPointId as the current value', async () => {
    const { select } = await setup(undefined, '900005');
    expect(await select.getValueText()).toBe(MOCK_ZBOXES[4].name);
  });
});
