// SPDX-License-Identifier: UNLICENSED
// Metadata ipfs://QmWG1ZLA4U5QvmzzmEjJ9ZoJQvQP5KhTUGYum1bSymJVGZ
pragma solidity 0.8.24;

contract Contract {

    unknown var1__1; // Slot #0
    unknown var2__2; // Slot #1

    fallback() external payable {
        require(msg.value == 0);
        if ((msg.data.length < 0x4) == 0) {
            undefined local1 = msg.data >>> 0xe0; // #refs 9
            if ((0xb31c98d9 > local1) == 0) {
                if (msg.sig == b31c98d9) {
                    $b31c98d9();
                } else {
                    if (msg.sig == ba13a572) {
                        $ba13a572();
                    } else {
                        if (msg.sig == d126d3e7) {
                            $d126d3e7();
                        } else {
                            if (msg.sig == d89f3123) {
                                $d89f3123();
                            } else {
                                if (msg.sig == ff3f982f) {
                                    $ff3f982f();
                                } else {
                                    revert();
                                }
                            }
                        }
                    }
                }
            }
            if (msg.sig == 379607f5) {
                $379607f5();
            } else {
                if (msg.sig == 4c06561f) {
                    $4c06561f();
                } else {
                    if (msg.sig == 82ba05f1) {
                        $82ba05f1();
                    } else {
                        if (msg.sig == 8da5cb5b) {
                            $8da5cb5b();
                        } else {
                            revert();
                        }
                    }
                }
            }
        }
        revert();
    }

    function b31c98d9(/*no signature*/) public {
        undefined local4 = 0x4; // #refs 4
        uint local5 = msg.data.length; // #refs 6
        require((local5 - local4 < 0x40) == 0);
        undefined local6 = 0xffffffffffffffff; // #refs 1
        undefined local7 = msg.data[local4]; // #refs 1
        require((local7 > local6) == 0);
        undefined local9 = local4 + local7; // #refs 3
        require(local9 + 0x1f < local5);
        undefined local10 = msg.data[local9]; // #refs 39
        require((local10 > 0xffffffffffffffff) == 0);
        require((local9 + (local10 << 0x5) + 0x20 > local5) == 0);
        undefined local11 = msg.data[local4 + 0x20]; // #refs 1
        require((local11 > local6) == 0);
        undefined local13 = local4 + local11; // #refs 3
        require(local13 + 0x1f < local5);
        undefined local14 = msg.data[local13]; // #refs 56
        require((local14 > 0xffffffffffffffff) == 0);
        require((local13 + local14 + 0x20 > local5) == 0);
        require(msg.sender == ((0x1 << 0xa0) - 0x1 & var_1), "not owner");
        undefined local17 = memory[0x40]; // #refs 67
        assert((local10 > 0xffffffffffffffff) == 0, 0x41);
        undefined local20 = memory[0x40]; // #refs 23
        if (local10 == 0 == 0) {
            undefined local23 = 0x0; // #refs 4
            if ((local23 < local10) == 0 == 0) {
                undefined local24 = local9 + 0x20; // #refs 10
                assert(local23 < local10, 0x32);
                undefined local25 = 0x20 * local23 + local24; // #refs 2
                require((local25 + 0x20 - local25 < 0x20) == 0);
                undefined local27 = msg.data[local25]; // #refs 1
                require(local27 == (local27 & 0xff));
                assert(local23 < memory[local20], 0x32);
                undefined local29 = 0x1 + local23; // #refs 4
                if ((local29 < local10) == 0 == 0) {
                    assert(local29 < local10, 0x32);
                    undefined local30 = 0x20 * local29 + local24; // #refs 2
                    require((local30 + 0x20 - local30 < 0x20) == 0);
                    undefined local32 = msg.data[local30]; // #refs 1
                    require(local32 == (local32 & 0xff));
                    assert(local29 < memory[local20], 0x32);
                    undefined local34 = 0x1 + local29; // #refs 4
                    if ((local34 < local10) == 0 == 0) {
                        assert(local34 < local10, 0x32);
                        undefined local35 = 0x20 * local34 + local24; // #refs 2
                        require((local35 + 0x20 - local35 < 0x20) == 0);
                        undefined local37 = msg.data[local35]; // #refs 1
                        require(local37 == (local37 & 0xff));
                        assert(local34 < memory[local20], 0x32);
                        undefined local39 = 0x1 + local34; // #refs 4
                        if ((local39 < local10) == 0 == 0) {
                            assert(local39 < local10, 0x32);
                            undefined local40 = 0x20 * local39 + local24; // #refs 2
                            require((local40 + 0x20 - local40 < 0x20) == 0);
                            undefined local42 = msg.data[local40]; // #refs 1
                            require(local42 == (local42 & 0xff));
                            assert(local39 < memory[local20], 0x32);
                            undefined local44 = 0x1 + local39; // #refs 4
                            if ((local44 < local10) == 0 == 0) {
                                assert(local44 < local10, 0x32);
                                undefined local45 = 0x20 * local44 + local24; // #refs 2
                                require((local45 + 0x20 - local45 < 0x20) == 0);
                                undefined local47 = msg.data[local45]; // #refs 1
                                require(local47 == (local47 & 0xff));
                                assert(local44 < memory[local20], 0x32);
                                undefined local49 = 0x1 + local44; // #refs 4
                                if ((local49 < local10) == 0 == 0) {
                                    assert(local49 < local10, 0x32);
                                    undefined local50 = 0x20 * local49 + local24; // #refs 2
                                    require((local50 + 0x20 - local50 < 0x20) == 0);
                                    undefined local52 = msg.data[local50]; // #refs 1
                                    require(local52 == (local52 & 0xff));
                                    if ((local49 < memory[local20]) == 0) {
                                    }
                                    undefined local54 = 0x1 + local49; // #refs 4
                                    if ((local54 < local10) == 0 == 0) {
                                        if ((local54 < local10) == 0) {
                                        }
                                        undefined local55 = 0x20 * local54 + local24; // #refs 2
                                        require((local55 + 0x20 - local55 < 0x20) == 0);
                                        undefined local57 = msg.data[local55]; // #refs 1
                                        require(local57 == (local57 & 0xff));
                                        if ((local54 < memory[local20]) == 0) {
                                        }
                                        undefined local59 = 0x1 + local54; // #refs 4
                                        if ((local59 < local10) == 0 == 0) {
                                            if ((local59 < local10) == 0) {
                                            }
                                            undefined local60 = 0x20 * local59 + local24; // #refs 2
                                            require((local60 + 0x20 - local60 < 0x20) == 0);
                                            undefined local62 = msg.data[local60]; // #refs 1
                                            require(local62 == (local62 & 0xff));
                                            if ((local59 < memory[local20]) == 0) {
                                            }
                                            undefined local64 = 0x1 + local59; // #refs 4
                                            if ((local64 < local10) == 0 == 0) {
                                                if ((local64 < local10) == 0) {
                                                }
                                                undefined local65 = 0x20 * local64 + local24; // #refs 2
                                                require((local65 + 0x20 - local65 < 0x20) == 0);
                                                undefined local67 = msg.data[local65]; // #refs 1
                                                require(local67 == (local67 & 0xff));
                                                if ((local64 < memory[local20]) == 0) {
                                                }
                                                undefined local69 = 0x1 + local64; // #refs 4
                                                if ((local69 < local10) == 0 == 0) {
                                                    if ((local69 < local10) == 0) {
                                                    }
                                                    undefined local70 = 0x20 * local69 + local24; // #refs 2
                                                    require((local70 + 0x20 - local70 < 0x20) == 0);
                                                    undefined local72 = msg.data[local70]; // #refs 1
                                                    require(local72 == (local72 & 0xff));
                                                    if ((local69 < memory[local20]) == 0) {
                                                    }
                                                    undefined local74 = 0x1 + local69; // #refs 4
                                                    if ((local74 < local10) == 0 == 0) {
                                                        if ((local74 < local10) == 0) {
                                                        }
                                                        undefined local75 = 0x20 * local74 + local24; // #refs 2
                                                        require((local75 + 0x20 - local75 < 0x20) == 0);
                                                        undefined local77 = msg.data[local75]; // #refs 1
                                                        require(local77 == (local77 & 0xff));
                                                        if ((local74 < memory[local20]) == 0) {
                                                        }
                                                    }
                                                    undefined local79 = memory[0x40]; // #refs 5
                                                    undefined local82 = local13 + 0x20; // #refs 2
                                                    undefined local84 = memory[0x40]; // #refs 32
                                                    undefined local88 = 0x24 + memory[0x40]; // #refs 43
                                                    undefined local89 = memory[local79]; // #refs 10
                                                    undefined local90 = 0x20; // #refs 112
                                                    undefined local91 = 0x0; // #refs 1
                                                    if ((local91 < local89) == 0 == 0) {
                                                        if ((0x1 + local91 < local89) == 0 == 0) {
                                                            if ((0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                if ((0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                    if ((0x1 + 0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                        if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                            if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                                if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                                    if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                                        if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                                            if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + local91 < local89) == 0 == 0) {
                                                                                            }
                                                                                            undefined local122 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local88 + 0x80; // #refs 3
                                                                                            undefined local123 = memory[local17]; // #refs 11
                                                                                            undefined local125 = local90 + local122 + (local123 << 0x5); // #refs 1
                                                                                            undefined local129 = memory[memory[local90 + local17]]; // #refs 10
                                                                                            if ((0x0 < local129) == 0 == 0) {
                                                                                                if ((0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                    if ((0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                        if ((0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                            if ((0x1 + 0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                                if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                                    if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                                        if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                                            if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                                                if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                                                    if ((0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x1 + 0x0 < local129) == 0 == 0) {
                                                                                                                                    }
                                                                                                                                    undefined local162 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                                                    undefined local163 = memory[local84]; // #refs 11
                                                                                                                                    undefined local164 = 0x0; // #refs 2
                                                                                                                                    if ((local164 < local163) == 0 == 0) {
                                                                                                                                        undefined local165 = local84 + 0x20; // #refs 10
                                                                                                                                        undefined local166 = local162 + 0x20; // #refs 10
                                                                                                                                        undefined local167 = 0x20 + local164; // #refs 2
                                                                                                                                        if ((local167 < local163) == 0 == 0) {
                                                                                                                                            undefined local168 = 0x20 + local167; // #refs 2
                                                                                                                                            if ((local168 < local163) == 0 == 0) {
                                                                                                                                                undefined local169 = 0x20 + local168; // #refs 2
                                                                                                                                                if ((local169 < local163) == 0 == 0) {
                                                                                                                                                    undefined local170 = 0x20 + local169; // #refs 2
                                                                                                                                                    if ((local170 < local163) == 0 == 0) {
                                                                                                                                                        undefined local171 = 0x20 + local170; // #refs 2
                                                                                                                                                        if ((local171 < local163) == 0 == 0) {
                                                                                                                                                            undefined local172 = 0x20 + local171; // #refs 2
                                                                                                                                                            if ((local172 < local163) == 0 == 0) {
                                                                                                                                                                undefined local173 = 0x20 + local172; // #refs 2
                                                                                                                                                                if ((local173 < local163) == 0 == 0) {
                                                                                                                                                                    undefined local174 = 0x20 + local173; // #refs 2
                                                                                                                                                                    if ((local174 < local163) == 0 == 0) {
                                                                                                                                                                        undefined local175 = 0x20 + local174; // #refs 2
                                                                                                                                                                        if ((local175 < local163) == 0 == 0) {
                                                                                                                                                                            undefined local176 = 0x20 + local175; // #refs 2
                                                                                                                                                                            if ((local176 < local163) == 0 == 0) {
                                                                                                                                                                            }
                                                                                                                                                                            undefined local178 = memory[0x40]; // #refs 3
                                                                                                                                                                        }
                                                                                                                                                                        undefined local177 = memory[0x40]; // #refs 3
                                                                                                                                                                    }
                                                                                                                                                                    undefined local176 = memory[0x40]; // #refs 3
                                                                                                                                                                }
                                                                                                                                                                undefined local175 = memory[0x40]; // #refs 3
                                                                                                                                                            }
                                                                                                                                                            undefined local174 = memory[0x40]; // #refs 3
                                                                                                                                                        }
                                                                                                                                                        undefined local173 = memory[0x40]; // #refs 3
                                                                                                                                                    }
                                                                                                                                                    undefined local172 = memory[0x40]; // #refs 3
                                                                                                                                                }
                                                                                                                                                undefined local171 = memory[0x40]; // #refs 3
                                                                                                                                            }
                                                                                                                                            undefined local170 = memory[0x40]; // #refs 3
                                                                                                                                        }
                                                                                                                                        undefined local169 = memory[0x40]; // #refs 3
                                                                                                                                    }
                                                                                                                                    undefined local166 = memory[0x40]; // #refs 3
                                                                                                                                }
                                                                                                                                undefined local159 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                                            }
                                                                                                                            undefined local156 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                                        }
                                                                                                                        undefined local153 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                                    }
                                                                                                                    undefined local150 = local90 + local90 + local90 + local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                                }
                                                                                                                undefined local147 = local90 + local90 + local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                            }
                                                                                                            undefined local144 = local90 + local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                        }
                                                                                                        undefined local141 = local90 + local90 + local90 + local125 + local90; // #refs 2
                                                                                                    }
                                                                                                    undefined local138 = local90 + local90 + local125 + local90; // #refs 2
                                                                                                }
                                                                                                undefined local135 = local90 + local125 + local90; // #refs 2
                                                                                            }
                                                                                        }
                                                                                        undefined local119 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local88 + 0x80; // #refs 2
                                                                                    }
                                                                                    undefined local116 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local90 + local88 + 0x80; // #refs 2
                                                                                }
                                                                                undefined local113 = local90 + local90 + local90 + local90 + local90 + local90 + local90 + local88 + 0x80; // #refs 2
                                                                            }
                                                                            undefined local110 = local90 + local90 + local90 + local90 + local90 + local90 + local88 + 0x80; // #refs 2
                                                                        }
                                                                        undefined local107 = local90 + local90 + local90 + local90 + local90 + local88 + 0x80; // #refs 2
                                                                    }
                                                                    undefined local104 = local90 + local90 + local90 + local90 + local88 + 0x80; // #refs 2
                                                                }
                                                                undefined local101 = local90 + local90 + local90 + local88 + 0x80; // #refs 2
                                                            }
                                                            undefined local98 = local90 + local90 + local88 + 0x80; // #refs 2
                                                        }
                                                        undefined local95 = local90 + local88 + 0x80; // #refs 2
                                                    }
                                                    undefined local92 = local88 + 0x80; // #refs 2
                                                }
                                                undefined local74 = memory[0x40]; // #refs 5
                                                undefined local77 = local13 + 0x20; // #refs 2
                                                undefined local79 = memory[0x40]; // #refs 2
                                                undefined local83 = 0x24 + memory[0x40]; // #refs 1
                                            }
                                            undefined local69 = memory[0x40]; // #refs 5
                                            undefined local72 = local13 + 0x20; // #refs 2
                                            undefined local74 = memory[0x40]; // #refs 2
                                            undefined local78 = 0x24 + memory[0x40]; // #refs 1
                                        }
                                        undefined local64 = memory[0x40]; // #refs 5
                                        undefined local67 = local13 + 0x20; // #refs 2
                                        undefined local69 = memory[0x40]; // #refs 2
                                        undefined local73 = 0x24 + memory[0x40]; // #refs 1
                                    }
                                    undefined local59 = memory[0x40]; // #refs 5
                                    undefined local62 = local13 + 0x20; // #refs 2
                                    undefined local64 = memory[0x40]; // #refs 2
                                    undefined local68 = 0x24 + memory[0x40]; // #refs 1
                                }
                                undefined local54 = memory[0x40]; // #refs 5
                                undefined local57 = local13 + 0x20; // #refs 2
                                undefined local59 = memory[0x40]; // #refs 2
                                undefined local63 = 0x24 + memory[0x40]; // #refs 1
                            }
                            undefined local49 = memory[0x40]; // #refs 5
                            undefined local52 = local13 + 0x20; // #refs 2
                            undefined local54 = memory[0x40]; // #refs 2
                            undefined local58 = 0x24 + memory[0x40]; // #refs 1
                        }
                        undefined local44 = memory[0x40]; // #refs 5
                        undefined local47 = local13 + 0x20; // #refs 2
                        undefined local49 = memory[0x40]; // #refs 2
                        undefined local53 = 0x24 + memory[0x40]; // #refs 1
                    }
                    undefined local39 = memory[0x40]; // #refs 5
                    undefined local42 = local13 + 0x20; // #refs 2
                    undefined local44 = memory[0x40]; // #refs 2
                    undefined local48 = 0x24 + memory[0x40]; // #refs 1
                }
                undefined local34 = memory[0x40]; // #refs 5
                undefined local37 = local13 + 0x20; // #refs 2
                undefined local39 = memory[0x40]; // #refs 2
                undefined local43 = 0x24 + memory[0x40]; // #refs 1
            }
            undefined local28 = memory[0x40]; // #refs 5
            undefined local31 = local13 + 0x20; // #refs 2
            undefined local33 = memory[0x40]; // #refs 2
            undefined local37 = 0x24 + memory[0x40]; // #refs 1
        }
    }

    function ba13a572(/*no signature*/) public returns (unknown) {
        return var_2;
    }

    function d126d3e7(/*no signature*/) public {
        undefined local3 = 0x4; // #refs 2
        require((msg.data.length - local3 < 0x40) == 0);
        undefined local5 = msg.data[local3]; // #refs 2
        require(local5 == (local5 & (0x1 << 0xa0) - 0x1));
        require(msg.sender == ((0x1 << 0xa0) - 0x1 & var_1), "not owner");
        undefined local7 = memory[0x40]; // #refs 2
        undefined local10 = memory[0x40]; // #refs 1
        require(call(gasleft(),0x167,0x0,local10,0x64 + local7 - local10,local10,0x20) == 0 == 0);
        undefined local15 = memory[0x40]; // #refs 3
        require((local15 + returndatasize() - local15 < 0x20) == 0);
        undefined local18 = memory[local15]; // #refs 2
        require(local18 == local18 << 0x19 >> 0x19);
    }

    function d89f3123(/*no signature*/) public {
        undefined local2 = 0x4; // #refs 2
        require((msg.data.length - local2 < 0x20) == 0);
        undefined local4 = msg.data[local2]; // #refs 1
        require(local4 == (local4 & (0x1 << 0xa0) - 0x1));
    }

    function ff3f982f(/*no signature*/) public {
        undefined local4 = 0x4; // #refs 4
        uint local5 = msg.data.length; // #refs 6
        require((local5 - local4 < 0x60) == 0);
        undefined local6 = 0xffffffffffffffff; // #refs 1
        undefined local7 = msg.data[local4]; // #refs 1
        require((local7 > local6) == 0);
        undefined local9 = local4 + local7; // #refs 3
        require(local9 + 0x1f < local5);
        undefined local10 = msg.data[local9]; // #refs 6
        require((local10 > 0xffffffffffffffff) == 0);
        require((local9 + local10 + 0x20 > local5) == 0);
        undefined local11 = msg.data[local4 + 0x20]; // #refs 1
        require((local11 > local6) == 0);
        undefined local13 = local4 + local11; // #refs 3
        require(local13 + 0x1f < local5);
        undefined local14 = msg.data[local13]; // #refs 1
        require((local14 > 0xffffffffffffffff) == 0);
        require((local13 + (local14 << 0x5) + 0x20 > local5) == 0);
        require(msg.sender == ((0x1 << 0xa0) - 0x1 & var_1), "not owner");
        undefined local15 = local9 + 0x20; // #refs 2
        undefined local17 = memory[0x40]; // #refs 5
    }

    function 379607f5(/*no signature*/) public {
        require((msg.data.length - 0x4 < 0x20) == 0);
        require(msg.sender == ((0x1 << 0xa0) - 0x1 & var_1), "not owner");
        undefined local8 = memory[0x40]; // #refs 1
    }

    function 4c06561f(/*no signature*/) public {
        undefined local4 = 0x4; // #refs 4
        uint local5 = msg.data.length; // #refs 6
        require((local5 - local4 < 0x40) == 0);
        undefined local6 = 0xffffffffffffffff; // #refs 1
        undefined local7 = msg.data[local4]; // #refs 1
        require((local7 > local6) == 0);
        undefined local9 = local4 + local7; // #refs 3
        require(local9 + 0x1f < local5);
        undefined local10 = msg.data[local9]; // #refs 6
        require((local10 > 0xffffffffffffffff) == 0);
        require((local9 + local10 + 0x20 > local5) == 0);
        undefined local11 = msg.data[local4 + 0x20]; // #refs 1
        require((local11 > local6) == 0);
        undefined local13 = local4 + local11; // #refs 3
        require(local13 + 0x1f < local5);
        undefined local14 = msg.data[local13]; // #refs 1
        require((local14 > 0xffffffffffffffff) == 0);
        require((local13 + local14 + 0x20 > local5) == 0);
        require(msg.sender == ((0x1 << 0xa0) - 0x1 & var_1), "not owner");
        undefined local15 = local9 + 0x20; // #refs 2
        undefined local17 = memory[0x40]; // #refs 3
    }

    function 82ba05f1(/*no signature*/) public {
        undefined local3 = 0x4; // #refs 4
        require((msg.data.length - local3 < 0x60) == 0);
        undefined local5 = msg.data[local3]; // #refs 2
        require(local5 == (local5 & (0x1 << 0xa0) - 0x1));
        undefined local7 = msg.data[local3 + 0x20]; // #refs 2
        require(local7 == (local7 & (0x1 << 0xa0) - 0x1));
        undefined local8 = msg.data[local3 + 0x40]; // #refs 4
        require(local8 == local8 << 0x19 >> 0x19);
        require(msg.sender == ((0x1 << 0xa0) - 0x1 & var_1), "not owner");
        undefined local9 = memory[0x40]; // #refs 3
        undefined local11 = memory[0x40]; // #refs 1
        require(call(gasleft(),0x167,0x0,local11,0x84 + local9 - local11,local11,0x20) == 0 == 0);
        undefined local16 = memory[0x40]; // #refs 3
        require((local16 + returndatasize() - local16 < 0x20) == 0);
        undefined local19 = memory[local16]; // #refs 2
        require(local19 == local19 << 0x19 >> 0x19);
    }

    function 8da5cb5b(/*no signature*/) public returns (unknown) {
        return var_1;
    }

}

