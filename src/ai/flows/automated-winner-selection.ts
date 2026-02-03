'use server';

/**
 * @fileOverview Implements the automated winner selection flow for the MytelPay Lucky Draw application.
 *
 * This file contains the logic to select a random, available employee as the winner upon spin completion,
 * ensuring that no employee wins twice by verifying uniqueness with an AI tool.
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

// Define the tool to verify employee uniqueness
const verifyEmployeeUniqueness = ai.defineTool(
  {
    name: 'verifyEmployeeUniqueness',
    description: 'Verifies that the selected employee has not already won.',
    inputSchema: z.object({
      employeeId: z.string().describe('The ID of the employee to verify.'),
      winners: z.array(z.string()).describe('List of already winning employee IDs'),
    }),
    outputSchema: z.boolean().describe('Returns true if the employee is unique (has not won before), false otherwise.'),
  },
  async (input) => {
    return !input.winners.includes(input.employeeId);
  }
);

const selectWinnerPrompt = ai.definePrompt({
  name: 'selectWinnerPrompt',
  input: {schema: SelectWinnerInputSchema},
  output: {schema: SelectWinnerOutputSchema},
  tools: [verifyEmployeeUniqueness],
  prompt: `Select a random employee from the list who is available and has not won before.

Here are the available employees:

{{#each employees}}
  {{#if (eq status "available")}}
    - ID: {{id}}, Name: {{name}}, Title: {{title}}, Department: {{department}}
  {{/if}}
{{/each}}

Consider these winners:
{{#each winners}}
  - {{this}}
{{/each}}

Use the 'verifyEmployeeUniqueness' tool to make sure that the randomly selected employee has not won before.

If no employee is available, return an appropriate reason in the reason field. Return only valid JSON.
`,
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

    // Get the list of previously winning employee ids
    const winners: string[] = input.employees.filter(e => e.status === 'won').map(e => e.id);

    // Select a random available employee
    const randomIndex = Math.floor(Math.random() * availableEmployees.length);
    const potentialWinner = availableEmployees[randomIndex];

    // Verify that the selected employee has not won before
    const isUnique = await verifyEmployeeUniqueness({
      employeeId: potentialWinner.id,
      winners: winners,
    });

    if (isUnique) {
      return {
        winnerId: potentialWinner.id,
      };
    } else {
      // If the employee has already won, return a reason
      return {
        reason: 'The randomly selected employee has already won.',
      };
    }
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
