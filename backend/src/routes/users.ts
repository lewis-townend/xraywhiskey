import { Router } from 'express'

const router = Router()

router.get('/', (req, res) => {
  res.json({
    success: true,
    users: [
      { id: 1, name: 'John' },
      { id: 2, name: 'Jane' }
    ]
  })
})

router.get('/:id', (req, res) => {
  res.json({
    success: true,
    userId: req.params.id
  })
})

export default router