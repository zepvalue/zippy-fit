import { createOutputPlan } from '../outputPlan';

describe('createOutputPlan', () => {
  it('starts by binding photo and video together', () => {
    const plan = createOutputPlan();
    expect(plan.outputs()).toBe('both');
    expect(plan.ready()).toBe(false);
  });

  it('stays combined once the camera accepts both outputs', () => {
    const plan = createOutputPlan();
    plan.configured();
    expect(plan.ready()).toBe(true);
    expect(plan.wantVideo()).toBe(false); // nothing to rebind
    expect(plan.outputs()).toBe('both');
  });

  it('falls back to photo only when the camera rejects the combination', () => {
    const plan = createOutputPlan();
    expect(plan.failed()).toBe('retry');
    expect(plan.outputs()).toBe('photo');
    expect(plan.ready()).toBe(false);
  });

  it('switches to video for a recording, then back to photo', () => {
    const plan = createOutputPlan();
    plan.failed();
    plan.configured();
    expect(plan.wantVideo()).toBe(true);
    expect(plan.outputs()).toBe('video');
    expect(plan.ready()).toBe(false);
    plan.configured();
    expect(plan.ready()).toBe(true);
    expect(plan.wantPhoto()).toBe(true);
    expect(plan.outputs()).toBe('photo');
  });

  it('does not rebind when the wanted output is already bound', () => {
    const plan = createOutputPlan();
    plan.failed();
    plan.configured();
    expect(plan.wantPhoto()).toBe(false);
    expect(plan.ready()).toBe(true);
  });

  it('does not fall back for errors after the combined session has worked', () => {
    const plan = createOutputPlan();
    plan.configured();
    expect(plan.failed()).toBe('fatal');
    expect(plan.outputs()).toBe('both');
  });

  it('reports a failure in split mode as fatal', () => {
    const plan = createOutputPlan();
    plan.failed();
    expect(plan.failed()).toBe('fatal');
  });
});
