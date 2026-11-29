// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { ref, Ref } from 'vue';
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoSlur, SlurNumberParams } from '../../smo/data/staffModifiers';
import { SmoOperation } from '../../smo/xform/operations';
import slurComp from '../components/dialogs/slur.vue';
import { replaceVueRoot, modalContainerId } from '../common';

export type SlurNumber = 'spacing' | 'thickness' | 'xOffset' | 'yOffset' | 'position' | 'position_end' | 'cp1x'
| 'cp1y' | 'cp2x' | 'cp2y' | 'orientation';

/**
 * Slur properties dialog.  Each edit is applied to the score as it is made; Cancel puts back
 * the slur as it was when the dialog opened.
 * @category SuiDialog
 */
export const SuiSlurAttributesDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const slur = parameters.modifier as SmoSlur;
  const backup = new SmoSlur(slur);
  // Same id, so the view can find the slur to replace or remove
  backup.attrs.id = slur.attrs.id;
  backup.associatedStaff = slur.associatedStaff;
  let changed = false;
  // true while 'Reset All Slurs' is updating the slurs in the score
  let updating = false;

  const enable: Ref<boolean> = ref(true);
  const pollUpdating = () => {
    setTimeout(() => {
      if (updating) {
        enable.value = false;
        pollUpdating();
      } else {
        enable.value = true;
      }
    }, 200);
  };

  const updateNumberCb = (param: SlurNumber, value: number) => {
    const current = new SmoSlur(slur);
    slur[param] = value;
    view.addOrUpdateStaffModifier(current, slur);
    changed = true;
  };
  const triggerDefaultsCb = () => {
    const params = SmoOperation.getDefaultSlurDirection(view.score, slur.startSelector, slur.endSelector);
    SlurNumberParams.forEach((key) => {
      slur[key] = params[key];
    });
    view.addOrUpdateStaffModifier(backup, slur);
    changed = true;
  };
  /** put every slur in the score back to its default shape, one at a time */
  const triggerResetAllCb = () => {
    triggerDefaultsCb();
    const slurs: SmoSlur[] = [];
    view.score.staves.forEach((staff) => {
      staff.modifiers.filter((x) => x.ctor === 'SmoSlur').forEach((smoObj) => {
        slurs.push(smoObj as SmoSlur);
      });
    });
    const updateSlur = async (other: SmoSlur) => {
      const params = SmoOperation.getDefaultSlurDirection(view.score, other.startSelector, other.endSelector);
      const original = new SmoSlur(other);
      SlurNumberParams.forEach((key) => {
        other[key] = params[key];
      });
      await view.addOrUpdateStaffModifier(original, other);
    };
    updating = true;
    const nextSlur = () => {
      setTimeout(() => {
        const other = slurs.pop();
        if (other) {
          updateSlur(other).then(nextSlur);
        } else {
          updating = false;
        }
      }, 1);
    };
    nextSlur();
    changed = true;
    pollUpdating();
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (updating || !changed) {
      return;
    }
    await view.addOrUpdateStaffModifier(slur, backup);
  };
  const removeCb = async () => {
    if (updating) {
      return;
    }
    await view.removeStaffModifier(backup);
  };

  const appParams = {
    domId: rootId,
    label: 'Slur Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    spacing: slur.spacing,
    thickness: slur.thickness,
    xOffset: slur.xOffset,
    yOffset: slur.yOffset,
    cp1x: slur.cp1x,
    cp1y: slur.cp1y,
    cp2x: slur.cp2x,
    cp2y: slur.cp2y,
    position: slur.position,
    position_end: slur.position_end,
    orientation: slur.orientation,
    enable,
    updateNumberCb,
    updateSelectCb: updateNumberCb,
    triggerDefaultsCb,
    triggerResetAllCb
  };

  InstallDialog({
    root: rootId,
    app: slurComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
