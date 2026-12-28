import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет: lakes', () => match('lakes'), 240000);
