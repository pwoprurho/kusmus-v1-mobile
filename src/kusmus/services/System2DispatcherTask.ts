import { dispatcherService } from './DispatcherService';

module.exports = async (taskData: any) => {
  const { app, sender, message } = taskData;
  console.log(`[System2DispatcherTask] Waking Dispatcher for event from ${app} by ${sender}`);
  
  try {
    // We format a simulated user input for the dispatcher
    const syntheticInput = `[SYSTEM EVENT] New message from ${sender} on ${app}: "${message}"`;
    
    // Classify intent using the locally running Gemma 3 (Dispatcher)
    const result = await dispatcherService.classifyIntent(syntheticInput);
    
    if (result) {
      console.log(`[System2DispatcherTask] Dispatcher routed event to: ${result.route}`);
      // In a full implementation, we could trigger a local notification or auto-reply here
    }
  } catch (e) {
    console.error('[System2DispatcherTask] Failed to process event', e);
  }
};
