import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';

const router = Router();

// Priority type definition
type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

// Apply authentication to all routes
router.use(authenticateToken);

// Get all tasks for the authenticated user
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { completed, priority, categoryId, search } = req.query;
    
    // Build where clause
    const where: any = {
      userId: req.user!.id,
    };

    // Filter by completion status
    if (completed !== undefined) {
      where.completed = completed === 'true';
    }

    // Filter by priority
    if (priority && typeof priority === 'string') {
      where.priority = priority.toUpperCase();
    }

    // Filter by category
    if (categoryId && typeof categoryId === 'string') {
      where.categoryId = categoryId;
    }

    // Search in title and description
    if (search && typeof search === 'string') {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        category: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
      orderBy: [
        { completed: 'asc' }, // Incomplete tasks first
        { priority: 'desc' }, // High priority first
        { createdAt: 'desc' }, // Most recent first
      ],
    });

    res.json({
      success: true,
      tasks,
    });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Create a new task
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, priority = 'MEDIUM', categoryId, dueDate } = req.body;

    // Validate required fields
    if (!title?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Task title is required',
      });
    }

    // Validate title length
    if (title.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Task title must be 100 characters or less',
      });
    }

    // Validate description length
    if (description && description.length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Task description must be 500 characters or less',
      });
    }

    // Validate priority
    const validPriorities = ['LOW', 'MEDIUM', 'HIGH'];
    if (!validPriorities.includes(priority.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Priority must be LOW, MEDIUM, or HIGH',
      });
    }

    // Validate category belongs to user
    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: {
          id: categoryId,
          userId: req.user!.id,
        },
      });

      if (!category) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category',
        });
      }
    }

    // Create task
    const task = await prisma.task.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        priority: priority.toUpperCase(),
        categoryId: categoryId || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        userId: req.user!.id,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      message: 'Task created successfully',
      task,
    });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Get a specific task
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const task = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    res.json({
      success: true,
      task,
    });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Update a task
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, priority, categoryId, dueDate } = req.body;

    // Verify task exists and belongs to user
    const existingTask = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // Validate fields if provided
    if (title !== undefined) {
      if (!title?.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Task title is required',
        });
      }
      if (title.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Task title must be 100 characters or less',
        });
      }
    }

    if (description !== undefined && description && description.length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Task description must be 500 characters or less',
      });
    }

    if (priority !== undefined) {
      const validPriorities = ['LOW', 'MEDIUM', 'HIGH'];
      if (!validPriorities.includes(priority.toUpperCase())) {
        return res.status(400).json({
          success: false,
          message: 'Priority must be LOW, MEDIUM, or HIGH',
        });
      }
    }

    // Validate category belongs to user
    if (categoryId !== undefined && categoryId !== null) {
      const category = await prisma.category.findFirst({
        where: {
          id: categoryId,
          userId: req.user!.id,
        },
      });

      if (!category) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category',
        });
      }
    }

    // Update task
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(priority !== undefined && { priority: priority.toUpperCase() }),
        ...(categoryId !== undefined && { categoryId: categoryId || null }),
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
    });

    res.json({
      success: true,
      message: 'Task updated successfully',
      task,
    });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Toggle task completion
router.patch('/:id/toggle', async (req: AuthRequest, res: Response) => {
  try {
    // Verify task exists and belongs to user
    const existingTask = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // Toggle completion status
    const newCompleted = !existingTask.completed;
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: {
        completed: newCompleted,
        completedAt: newCompleted ? new Date() : null,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
    });

    res.json({
      success: true,
      message: `Task marked as ${newCompleted ? 'completed' : 'incomplete'}`,
      task,
    });
  } catch (error) {
    console.error('Toggle task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Delete a task
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Verify task exists and belongs to user
    const existingTask = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // Delete task
    await prisma.task.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

export default router;