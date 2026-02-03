'use server';

/**
 * @fileOverview Implements the automated winner selection flow for the MytelPay Lucky Draw application.
 *
 * This file contains the logic to select a random, available employee as the winner upon spin completion,
 * ensuring that no employee wins twice.
 *
 * @module automatedWinnerSelection
 * @exports {
 *   selectWinner,
 *   SelectWinnerInput,
 *   SelectWinnerOutput
 * }
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

// Define the input schema
const SelectWinnerInputSchema = z.object({
  employees: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      title: z.string(),
      department: z.string(),
      imageUrl: z.string(),
      status: z.enum(['available', 'won']),
    })
  ).describe('An array of employee objects.'),
});

export type SelectWinnerInput = z.infer<typeof SelectWinnerInputSchema>;

// Define the output schema
const SelectWinnerOutputSchema = z.object({
  winnerId: z.string().optional().describe('The ID of the selected winner.'),
  reason: z.string().optional().describe('The reason no winner was selected.'),
});

export type SelectWinnerOutput = z.infer<typeof SelectWinnerOutputSchema>;

const selectWinnerPrompt = ai.definePrompt({
  name: 'selectWinnerPrompt',
  input: {schema: SelectWinnerInputSchema},
  output: {schema: SelectWinnerOutputSchema},
  prompt: `You are the judge of the MytelPay Lucky Draw 2025. 
Your task is to select exactly one winner from the provided list of employees who have the status "available".

Criteria:
1. The employee must have status "available".
2. You must pick randomly but fairly.

Available Employees:
{{#each employees}}
  {{#if (eq status "available")}}
    - ID: {{id}}, Name: {{name}}, Title: {{title}}, Department: {{department}}
  {{/if}}
{{/each}}

If no employees are available, explain this in the "reason" field. 
Otherwise, return the selected employee's ID in the "winnerId" field.`,
});

// Define the Genkit flow
const selectWinnerFlow = ai.defineFlow(
  {
    name: 'selectWinnerFlow',
    inputSchema: SelectWinnerInputSchema,
    outputSchema: SelectWinnerOutputSchema,
  },
  async input => {
    // Filter out already won employees.
    const availableEmployees = input.employees.filter(employee => employee.status === 'available');

    if (availableEmployees.length === 0) {
      return {
        reason: 'No available employees to select from.',
      };
    }

    // Call the prompt to let AI choose fairly
    const { output } = await selectWinnerPrompt(input);
    
    // Fallback logic in case AI fails to return a valid ID
    if (!output?.winnerId || !availableEmployees.some(e => e.id === output.winnerId)) {
        const randomIndex = Math.floor(Math.random() * availableEmployees.length);
        return {
            winnerId: availableEmployees[randomIndex].id
        };
    }

    return output;
  }
);

/**
 * Selects a winner from the list of employees.
 * @param input The input object containing the list of employees.
 * @returns The output object containing the winner's ID or a reason if no winner could be selected.
 */
export async function selectWinner(input: SelectWinnerInput): Promise<SelectWinnerOutput> {
  return selectWinnerFlow(input);
}
