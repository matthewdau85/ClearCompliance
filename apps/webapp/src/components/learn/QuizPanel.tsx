// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Quiz Panel Component
 *
 * Renders interactive multiple-choice quizzes parsed from lesson quizQuestions JSON.
 * Gates lesson completion on a passing score (70%+).
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface QuizPanelProps {
  quizQuestionsJson: string | null | undefined;
  onComplete: (score?: number) => void;
  isCompleted: boolean;
  isPending?: boolean;
}

const PASS_THRESHOLD = 70;

export function QuizPanel({
  quizQuestionsJson,
  onComplete,
  isCompleted,
  isPending,
}: QuizPanelProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  // Parse quiz questions
  let questions: QuizQuestion[] = [];
  if (quizQuestionsJson) {
    try {
      questions = JSON.parse(quizQuestionsJson);
    } catch {
      questions = [];
    }
  }

  // No quiz — simple mark complete
  if (questions.length === 0) {
    if (isCompleted) {
      return (
        <div className="flex items-center gap-2 pt-4 border-t">
          <Badge variant="success">Completed</Badge>
        </div>
      );
    }
    return (
      <div className="pt-4 border-t">
        <Button onClick={() => onComplete(undefined)} disabled={isPending} loading={isPending}>
          Mark as Read
        </Button>
      </div>
    );
  }

  // Already completed — show badge
  if (isCompleted && !submitted) {
    return (
      <div className="flex items-center gap-2 pt-4 border-t">
        <Badge variant="success">Completed</Badge>
        <span className="text-sm text-muted-foreground">Quiz passed</span>
      </div>
    );
  }

  const handleSelect = (questionIndex: number, optionIndex: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionIndex]: optionIndex }));
  };

  const handleSubmit = () => {
    const correct = questions.filter((q, i) => answers[i] === q.correctIndex).length;
    const pct = Math.round((correct / questions.length) * 100);
    setScore(pct);
    setSubmitted(true);
  };

  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
    setScore(null);
  };

  const allAnswered = Object.keys(answers).length === questions.length;
  const passed = score !== null && score >= PASS_THRESHOLD;

  return (
    <div className="space-y-6 pt-6 border-t">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Quiz</h3>
        <span className="text-sm text-muted-foreground">
          {questions.length} question{questions.length !== 1 ? 's' : ''} — {PASS_THRESHOLD}% to pass
        </span>
      </div>

      {questions.map((q, qi) => {
        const userAnswer = answers[qi];
        const isCorrect = submitted && userAnswer === q.correctIndex;
        const isWrong = submitted && userAnswer !== undefined && userAnswer !== q.correctIndex;

        return (
          <Card
            key={qi}
            className={
              submitted ? (isCorrect ? 'border-green-300' : isWrong ? 'border-red-300' : '') : ''
            }
          >
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">
                {qi + 1}. {q.question}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {q.options.map((opt, oi) => {
                const isSelected = userAnswer === oi;
                const isCorrectOption = q.correctIndex === oi;

                let optionClass = 'border rounded-lg p-3 text-sm cursor-pointer transition-colors ';
                if (submitted) {
                  if (isCorrectOption) {
                    optionClass += 'border-green-400 bg-green-50 dark:bg-green-950/30';
                  } else if (isSelected && !isCorrectOption) {
                    optionClass += 'border-red-400 bg-red-50 dark:bg-red-950/30';
                  } else {
                    optionClass += 'border-muted opacity-60';
                  }
                } else if (isSelected) {
                  optionClass += 'border-primary bg-primary/5';
                } else {
                  optionClass += 'border-muted hover:border-primary/50 hover:bg-muted/30';
                }

                return (
                  <button
                    key={oi}
                    onClick={() => handleSelect(qi, oi)}
                    disabled={submitted}
                    className={`w-full text-left ${optionClass}`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-6 w-6 rounded-full border-2 flex items-center justify-center text-xs font-medium shrink-0 ${
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-muted-foreground/30'
                        }`}
                      >
                        {String.fromCharCode(65 + oi)}
                      </div>
                      <span>{opt}</span>
                    </div>
                  </button>
                );
              })}

              {/* Explanation after submit */}
              {submitted && (isCorrect || isWrong) && (
                <div
                  className={`mt-3 rounded-lg p-3 text-sm ${
                    isCorrect
                      ? 'bg-green-50 dark:bg-green-950/20 text-green-800 dark:text-green-300'
                      : 'bg-red-50 dark:bg-red-950/20 text-red-800 dark:text-red-300'
                  }`}
                >
                  {isCorrect ? 'Correct! ' : 'Incorrect. '}
                  {q.explanation}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {/* Actions */}
      <div className="flex items-center justify-between pt-2">
        {!submitted ? (
          <>
            <span className="text-sm text-muted-foreground">
              {Object.keys(answers).length} of {questions.length} answered
            </span>
            <Button onClick={handleSubmit} disabled={!allAnswered}>
              Submit Answers
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <Badge variant={passed ? 'success' : 'destructive'}>{score}%</Badge>
              <span className="text-sm font-medium">
                {passed ? 'Passed!' : `Need ${PASS_THRESHOLD}% to pass`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!passed && (
                <Button variant="outline" onClick={handleRetry}>
                  Try Again
                </Button>
              )}
              {passed && !isCompleted && (
                <Button onClick={() => onComplete(score!)} disabled={isPending} loading={isPending}>
                  Complete Lesson
                </Button>
              )}
              {passed && isCompleted && <Badge variant="success">Completed</Badge>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
