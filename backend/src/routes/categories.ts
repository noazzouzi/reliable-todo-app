import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';

const router = Router();

// Apply authentication to all routes
router.use(authenticateToken);

// Get all categories for the authenticated user
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const categories = await prisma.category.findMany({
      where: {
        userId: req.user!.id,
      },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    res.json({
      success: true,
      categories,
    });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Create a new category
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { name, color = '#3B82F6' } = req.body;

    // Validate required fields
    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required',
      });
    }

    // Validate name length
    if (name.length > 50) {
      return res.status(400).json({
        success: false,
        message: 'Category name must be 50 characters or less',
      });
    }

    // Validate color format (hex color)
    const colorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    if (!colorRegex.test(color)) {
      return res.status(400).json({
        success: false,
        message: 'Color must be a valid hex color (e.g., #FF0000)',
      });
    }

    // Check for duplicate category name for this user
    const existingCategory = await prisma.category.findFirst({
      where: {
        userId: req.user!.id,
        name: name.trim(),
      },
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: 'Category with this name already exists',
      });
    }

    // Check category limit (max 20 categories per user)
    const categoryCount = await prisma.category.count({
      where: {
        userId: req.user!.id,
      },
    });

    if (categoryCount >= 20) {
      return res.status(400).json({
        success: false,
        message: 'Maximum of 20 categories allowed per user',
      });
    }

    // Create category
    const category = await prisma.category.create({
      data: {
        name: name.trim(),
        color,
        userId: req.user!.id,
      },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      category,
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Update a category
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { name, color } = req.body;

    // Verify category exists and belongs to user
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    // Validate fields if provided
    if (name !== undefined) {
      if (!name?.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Category name is required',
        });
      }
      if (name.length > 50) {
        return res.status(400).json({
          success: false,
          message: 'Category name must be 50 characters or less',
        });
      }

      // Check for duplicate category name (excluding current category)
      const duplicateCategory = await prisma.category.findFirst({
        where: {
          userId: req.user!.id,
          name: name.trim(),
          NOT: {
            id: req.params.id,
          },
        },
      });

      if (duplicateCategory) {
        return res.status(409).json({
          success: false,
          message: 'Category with this name already exists',
        });
      }
    }

    if (color !== undefined) {
      const colorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
      if (!colorRegex.test(color)) {
        return res.status(400).json({
          success: false,
          message: 'Color must be a valid hex color (e.g., #FF0000)',
        });
      }
    }

    // Update category
    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(color !== undefined && { color }),
      },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
    });

    res.json({
      success: true,
      message: 'Category updated successfully',
      category,
    });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Delete a category
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Verify category exists and belongs to user
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    // Check if category has tasks
    const taskCount = await prisma.task.count({
      where: {
        categoryId: req.params.id,
      },
    });

    if (taskCount > 0) {
      // Option 1: Prevent deletion if tasks exist
      // return res.status(400).json({
      //   success: false,
      //   message: 'Cannot delete category with existing tasks. Please move or delete tasks first.',
      // });

      // Option 2: Move tasks to null category (uncategorized)
      await prisma.task.updateMany({
        where: { categoryId: req.params.id },
        data: { categoryId: null },
      });
    }

    // Delete category
    await prisma.category.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: `Category deleted successfully${taskCount > 0 ? ` (${taskCount} tasks moved to uncategorized)` : ''}`,
    });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Get tasks in a specific category
router.get('/:id/tasks', async (req: AuthRequest, res: Response) => {
  try {
    // Verify category exists and belongs to user
    const category = await prisma.category.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    const tasks = await prisma.task.findMany({
      where: {
        categoryId: req.params.id,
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
      orderBy: [
        { completed: 'asc' },
        { priority: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    res.json({
      success: true,
      category,
      tasks,
    });
  } catch (error) {
    console.error('Get category tasks error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

export default router;