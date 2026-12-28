import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет: dunes', () => match('dunes'), 240000);
