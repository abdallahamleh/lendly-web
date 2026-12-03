// The mock Z-BOX step a viewer may press now (the backend's `parcelSimulation`).
export enum ParcelSimulationStep {
  DropoffDropped = 'dropoff_dropped',
  DropoffCollected = 'dropoff_collected',
  ReturnDropped = 'return_dropped',
  ReturnArrived = 'return_arrived',
}
