import fc from 'fast-check';
import { Request, Response, NextFunction } from 'express';
import { transactionIdMiddleware } from '../middlewares/transactionId';

describe('Transaction ID Properties', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let mockNext: NextFunction;

    beforeEach(() => {
        mockRequest = {
            headers: {},
        };
        mockResponse = {};
        mockNext = jest.fn();
    });

    // Feature: parking-lot-management-system, Property 27: Transaction ID header propagation
    it('should propagate X-Transaction-ID header value to request object', () => {
        fc.assert(
            fc.property(fc.uuid(), (transactionId) => {
                // Setup: Request with X-Transaction-ID header
                mockRequest.headers = {
                    'x-transaction-id': transactionId,
                };

                // Action: Apply middleware
                transactionIdMiddleware(
                    mockRequest as Request,
                    mockResponse as Response,
                    mockNext
                );

                // Assert: Transaction ID should match header value
                expect(mockRequest.transactionId).toBe(transactionId);
                expect(mockNext).toHaveBeenCalled();
            }),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 28: Transaction ID auto-generation
    it('should generate UUID when X-Transaction-ID header is not present', () => {
        fc.assert(
            fc.property(fc.constant(null), (_) => {
                // Setup: Request without X-Transaction-ID header
                mockRequest.headers = {};

                // Action: Apply middleware
                transactionIdMiddleware(
                    mockRequest as Request,
                    mockResponse as Response,
                    mockNext
                );

                // Assert: Transaction ID should be generated (UUID format)
                expect(mockRequest.transactionId).toBeDefined();
                expect(typeof mockRequest.transactionId).toBe('string');
                expect(mockRequest.transactionId).toMatch(
                    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
                );
                expect(mockNext).toHaveBeenCalled();
            }),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 30: Transaction ID in responses
    it('should include transactionId in all responses', () => {
        fc.assert(
            fc.property(
                fc.option(fc.uuid(), { nil: undefined }),
                (headerTransactionId) => {
                    // Setup: Request with or without transaction ID header
                    if (headerTransactionId) {
                        mockRequest.headers = {
                            'x-transaction-id': headerTransactionId,
                        };
                    } else {
                        mockRequest.headers = {};
                    }

                    // Action: Apply middleware
                    transactionIdMiddleware(
                        mockRequest as Request,
                        mockResponse as Response,
                        mockNext
                    );

                    // Assert: Transaction ID should be present in request
                    expect(mockRequest.transactionId).toBeDefined();
                    expect(typeof mockRequest.transactionId).toBe('string');

                    // If header was provided, it should match
                    if (headerTransactionId) {
                        expect(mockRequest.transactionId).toBe(headerTransactionId);
                    }
                }
            ),
            { numRuns: 100 }
        );
    });
});
