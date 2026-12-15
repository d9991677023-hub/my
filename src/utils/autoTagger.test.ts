import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUTO_TAG_SETTINGS_STORAGE_KEY,
  computeAutoTags,
  computeNoteTagDetails,
  getDefaultAutoTagRules,
  getDefaultAutoTagSettings,
  loadAutoTagSettings,
  resetAutoTagSettings,
  saveAutoTagSettings,
} from './autoTagger';

describe('autoTagger', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('assigns system tags for photo, voice, and links', () => {
    const rules = getDefaultAutoTagRules();

    expect(
      computeAutoTags({
        type: 'photo',
        content: 'Скан договора https://example.com/doc#1',
        rules,
      }),
    ).toEqual(['скан', 'ссылка', 'документ']);

    expect(
      computeAutoTags({
        type: 'voice',
        content: 'Голосовое напоминание',
        rules,
      }),
    ).toEqual(['голос']);
  });

  it('matches Russian word stems by prefix without matching inside middle of words', () => {
    const rules = getDefaultAutoTagRules();

    expect(
      computeAutoTags({
        type: 'text',
        content: 'Оплатил квитанцию 1200 рублей, нужно сделать покупки в магазине',
        rules,
      }),
    ).toEqual(['чек', 'задача', 'покупки']);

    // "контакт" contains "акт", "грубый" contains "руб", but neither starts with those prefixes
    expect(
      computeAutoTags({
        type: 'text',
        content: 'Контакт грубый без совпадений',
        rules,
      }),
    ).toEqual([]);
  });

  it('respects custom rules, disabled toggle, and dismissedTags', () => {
    const settings = {
      enabled: true,
      rules: [
        ...getDefaultAutoTagRules(),
        { id: 'r1', keyword: 'ремонт', tag: 'квартира' },
      ],
    };

    const details = computeNoteTagDetails({
      type: 'text',
      content: 'Ремонт кухни #срочно, оплата чека',
      settings,
      dismissedTags: ['чек'],
    });

    expect(details.explicitTags).toEqual(['срочно']);
    expect(details.autoTags).toEqual(['квартира']);
    expect(details.tags).toEqual(['срочно', 'квартира']);

    // When disabled, only explicit hashtags remain
    const disabledDetails = computeNoteTagDetails({
      type: 'photo',
      content: 'Ремонт #срочно',
      settings: { ...settings, enabled: false },
    });
    expect(disabledDetails.tags).toEqual(['срочно']);
  });

  it('loads, saves, and resets auto-tag settings in localStorage', () => {
    const defaults = getDefaultAutoTagSettings();
    expect(loadAutoTagSettings()).toEqual(defaults);

    const custom = {
      enabled: false,
      rules: [{ id: 'custom-1', keyword: 'билет', tag: 'поездка' }],
    };
    saveAutoTagSettings(custom);
    expect(window.localStorage.getItem(AUTO_TAG_SETTINGS_STORAGE_KEY)).toBeTruthy();
    expect(loadAutoTagSettings()).toEqual(custom);

    const reset = resetAutoTagSettings();
    expect(reset.enabled).toBe(true);
    expect(loadAutoTagSettings().rules.length).toBe(defaults.rules.length);
  });
});
