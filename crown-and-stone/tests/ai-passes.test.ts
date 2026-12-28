import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет: passes', () => match('passes'), 240000);
